using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using SkladApi;

var builder = WebApplication.CreateBuilder(args);

var connection = builder.Configuration.GetConnectionString("Db")
    ?? "Host=localhost;Port=5432;Database=sklad;Username=sklad;Password=sklad";
builder.Services.AddDbContext<AppDb>(o => o.UseNpgsql(connection));
builder.Services.AddControllers();
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<CaptchaService>();

// Ключи шифрования cookie сохраняем на диск, чтобы после перезапуска контейнера не выкидывало из системы.
if (Environment.GetEnvironmentVariable("DP_KEYS_DIR") is { Length: > 0 } keysDir)
    builder.Services.AddDataProtection().PersistKeysToFileSystem(new DirectoryInfo(keysDir));

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "sklad_auth";
        o.Cookie.HttpOnly = true;
        // Strict + JSON-only API: чужой сайт не может отправить запрос с нашей cookie (защита от CSRF).
        o.Cookie.SameSite = SameSiteMode.Strict;
        o.ExpireTimeSpan = TimeSpan.FromHours(12);
        o.SlidingExpiration = true;
        // Для API вместо редиректа на страницу входа — просто код ответа.
        o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
    });
// Все методы API закрыты, кроме помеченных [AllowAnonymous] (вход, регистрация, капча).
builder.Services.AddAuthorization(o => o.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

// Не больше 30 запросов в минуту к /api/auth с одного IP-адреса.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
});
// Реальный IP клиента берём из заголовка nginx. API наружу не опубликован (доступен только nginx в сети Docker),
// поэтому заголовку можно доверять.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
    SeedData.Init(scope.ServiceProvider.GetRequiredService<AppDb>());

app.UseForwardedHeaders();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
