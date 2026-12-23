using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace SkladApi.Controllers;

// Ограничение частоты: защита от перебора паролей и от засорения памяти капчами.
[ApiController, Route("api/auth"), EnableRateLimiting("auth")]
public partial class AuthController(AppDb db, CaptchaService captcha) : ControllerBase
{
    static readonly PasswordHasher<User> Hasher = new();

    public record RegisterDto(string? FullName, string? Login, string? Password, string? Password2, string? CaptchaId, string? CaptchaCode);
    public record LoginDto(string? Login, string? Password);

    [GeneratedRegex("^[a-z0-9_.-]{3,30}$")] private static partial Regex LoginRx();
    [GeneratedRegex(@"\d")] private static partial Regex DigitRx();
    [GeneratedRegex(@"\p{Lu}")] private static partial Regex UpperRx();
    [GeneratedRegex(@"\p{Ll}")] private static partial Regex LowerRx();

    [HttpGet("captcha"), AllowAnonymous]
    public IActionResult Captcha()
    {
        var (id, svg) = captcha.Create();
        Response.Headers.CacheControl = "no-store";
        return Ok(new { id, image = "data:image/svg+xml;base64," + Convert.ToBase64String(Encoding.UTF8.GetBytes(svg)) });
    }

    [HttpPost("register"), AllowAnonymous]
    public async Task<IActionResult> Register(RegisterDto d)
    {
        var login = (d.Login ?? "").Trim().ToLowerInvariant();
        var fullName = (d.FullName ?? "").Trim();
        var password = d.Password ?? "";
        var errors = new List<string>();

        if (!LoginRx().IsMatch(login)) errors.Add("Логин: 3–30 символов, латиница, цифры, «_», «.», «-».");
        if (fullName.Length is < 3 or > 100) errors.Add("Укажите ФИО (от 3 символов).");
        if (password.Length < 6 || !DigitRx().IsMatch(password) || !UpperRx().IsMatch(password) || !LowerRx().IsMatch(password))
            errors.Add("Пароль: не короче 6 символов, нужны заглавная буква, строчная буква и цифра.");
        if (password != d.Password2) errors.Add("Пароли не совпадают.");
        if (!captcha.Check(d.CaptchaId, d.CaptchaCode)) errors.Add("Неверный код с картинки. Введите новый код.");
        if (errors.Count == 0 && await db.Users.AnyAsync(u => u.Login == login)) errors.Add("Такой логин уже занят.");
        if (errors.Count > 0) return BadRequest(new { errors });

        var user = new User { Login = login, FullName = fullName };
        user.PasswordHash = Hasher.HashPassword(user, password);
        db.Users.Add(user);
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException) { return BadRequest(new { errors = new[] { "Такой логин уже занят." } }); }
        return Ok();
    }

    [HttpPost("login"), AllowAnonymous]
    public async Task<IActionResult> Login(LoginDto d)
    {
        var login = (d.Login ?? "").Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Login == login);
        if (user is null || Hasher.VerifyHashedPassword(user, user.PasswordHash, d.Password ?? "") == PasswordVerificationResult.Failed)
            return Unauthorized(new { errors = new[] { "Неверный логин или пароль." } });

        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()), new Claim(ClaimTypes.Name, user.FullName)],
            CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(new ClaimsPrincipal(identity));
        return Ok(new { user.Id, user.FullName, user.Login });
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync();
        return Ok();
    }

    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)) return Unauthorized();
        var user = await db.Users.FindAsync(id);  // пользователь мог быть удалён из базы
        return user is null ? Unauthorized() : Ok(new { user.Id, user.FullName, user.Login });
    }
}
