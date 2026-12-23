using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Caching.Memory;

namespace SkladApi;

/// <summary>
/// Капча для регистрации: 5 случайных символов, нарисованных в SVG «пикселями» с поворотом и шумом.
/// Ответ хранится только на сервере (в памяти, 5 минут) и используется один раз.
/// shortcut: защищает от простых ботов, не от целевого распознавания; для продакшена — reCAPTCHA/hCaptcha.
/// </summary>
public class CaptchaService(IMemoryCache cache)
{
    const string Chars = "ABCDEFGHJKLMNPRSTUVWXYZ23456789"; // без похожих O/0, I/1, Q

    // Шрифт 5×7: 7 строк по 5 точек, '#' — закрашено.
    static readonly Dictionary<char, string> Font = new()
    {
        ['A'] = " ### #   ##   #######   ##   ##   #",
        ['B'] = "#### #   ##   ##### #   ##   ##### ",
        ['C'] = " #####    #    #    #    #     ####",
        ['D'] = "#### #   ##   ##   ##   ##   ##### ",
        ['E'] = "######    #    #### #    #    #####",
        ['F'] = "######    #    #### #    #    #    ",
        ['G'] = " #####    #    #  ###   ##   # ####",
        ['H'] = "#   ##   ##   #######   ##   ##   #",
        ['J'] = "  ###   #    #    #    # #  #  ##  ",
        ['K'] = "#   ##  # # #  ##   # #  #  # #   #",
        ['L'] = "#    #    #    #    #    #    #####",
        ['M'] = "#   ### ### # ## # ##   ##   ##   #",
        ['N'] = "#   ###  ## # ##  ###   ##   ##   #",
        ['P'] = "#### #   ##   ##### #    #    #    ",
        ['R'] = "#### #   ##   ##### # #  #  # #   #",
        ['S'] = " #####    #     ###     #    ##### ",
        ['T'] = "#####  #    #    #    #    #    #  ",
        ['U'] = "#   ##   ##   ##   ##   ##   # ### ",
        ['V'] = "#   ##   ##   ##   ##   # # #   #  ",
        ['W'] = "#   ##   ##   ## # ## # ### ###   #",
        ['X'] = "#   ##   # # #   #   # # #   ##   #",
        ['Y'] = "#   ##   # # #   #    #    #    #  ",
        ['Z'] = "#####    #   #   #   #   #    #####",
        ['2'] = " ### #   #    #   #   #   #   #####",
        ['3'] = "####     #    # ###     #    ##### ",
        ['4'] = "#   ##   ##   ######    #    #    #",
        ['5'] = "######    #    ####     #    ##### ",
        ['6'] = " ### #    #    #### #   ##   # ### ",
        ['7'] = "#####    #   #   #    #    #    #  ",
        ['8'] = " ### #   ##   # ### #   ##   # ### ",
        ['9'] = " ### #   ##   # ####    #    # ### ",
    };

    public (string Id, string Svg) Create()
    {
        var code = new string(Enumerable.Range(0, 5).Select(_ => Chars[RandomNumberGenerator.GetInt32(Chars.Length)]).ToArray());
        var id = Guid.NewGuid().ToString("N");
        // Флуд капчами сдерживает ограничение частоты на /api/auth (см. Program.cs).
        cache.Set("captcha:" + id, code, TimeSpan.FromMinutes(5));
        return (id, Render(code));
    }

    /// <summary>Проверяет ответ. Код одноразовый: после любой попытки удаляется.</summary>
    public bool Check(string? id, string? answer)
    {
        if (string.IsNullOrEmpty(id) || answer is null) return false;
        var key = "captcha:" + id;
        if (!cache.TryGetValue(key, out string? code)) return false;
        cache.Remove(key);
        return string.Equals(code, answer.Trim(), StringComparison.OrdinalIgnoreCase);
    }

    static string Render(string code)
    {
        var r = Random.Shared;
        string F(double v) => v.ToString("0.#", CultureInfo.InvariantCulture);
        string Color(int lo, int hi) => $"rgb({r.Next(lo, hi)},{r.Next(lo, hi)},{r.Next(lo, hi)})";

        var sb = new StringBuilder("<svg xmlns='http://www.w3.org/2000/svg' width='200' height='64' viewBox='0 0 200 64'>");
        sb.Append("<rect width='200' height='64' fill='#faf6ea'/>");
        for (var i = 0; i < 7; i++)
            sb.Append($"<line x1='{r.Next(200)}' y1='{r.Next(64)}' x2='{r.Next(200)}' y2='{r.Next(64)}' stroke='{Color(120, 200)}' stroke-width='2'/>");

        for (var c = 0; c < code.Length; c++)
        {
            var x = 14 + c * 36 + r.Next(-3, 4);
            var y = 12 + r.Next(-4, 5);
            sb.Append($"<g transform='translate({x} {y}) rotate({r.Next(-22, 23)} 12 17) skewX({r.Next(-12, 13)})' fill='{Color(20, 110)}'>");
            var glyph = Font[code[c]];
            for (var i = 0; i < glyph.Length; i++)
                if (glyph[i] == '#')
                    sb.Append($"<rect x='{F(i % 5 * 5 + r.NextDouble() - .5)}' y='{F(i / 5 * 5 + r.NextDouble() - .5)}' width='5' height='5'/>");
            sb.Append("</g>");
        }

        for (var i = 0; i < 60; i++)
            sb.Append($"<circle cx='{r.Next(200)}' cy='{r.Next(64)}' r='{F(r.NextDouble() * 1.4 + .4)}' fill='{Color(0, 255)}'/>");
        return sb.Append("</svg>").ToString();
    }
}
