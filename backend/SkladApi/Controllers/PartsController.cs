using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace SkladApi.Controllers;

[ApiController, Route("api/parts")]
public class PartsController(AppDb db) : ControllerBase
{
    public record PartDto(string? Article, string? Name, string? Category, string? Machine, string? Brand,
                          string? Unit, string? Location, decimal? Price, int? MinQty, int? Quantity);
    public record MoveDto(string? Kind, int Qty, string? Comment);

    int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary>Список запчастей с поиском, фильтрами и сортировкой.</summary>
    [HttpGet]
    public async Task<IActionResult> List(string? q, string? category, string? machine, string? low, string sort = "name")
    {
        var onlyLow = low is "1" or "true";  // ?low=1 из адреса страницы — bool его не принимает
        var query = db.Parts.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(q))
        {
            var pattern = "%" + q.Trim() + "%";
            query = query.Where(p => EF.Functions.ILike(p.Name, pattern) || EF.Functions.ILike(p.Article, pattern)
                                  || EF.Functions.ILike(p.Brand, pattern));
        }
        if (!string.IsNullOrEmpty(category)) query = query.Where(p => p.Category == category);
        if (!string.IsNullOrEmpty(machine)) query = query.Where(p => p.Machine == machine);
        if (onlyLow) query = query.Where(p => p.Quantity <= p.MinQty);

        query = sort switch
        {
            "article" => query.OrderBy(p => p.Article),
            "qty" => query.OrderBy(p => p.Quantity).ThenBy(p => p.Name),
            "price" => query.OrderByDescending(p => p.Price),
            "location" => query.OrderBy(p => p.Location),
            _ => query.OrderBy(p => p.Name).ThenBy(p => p.Article),
        };
        return Ok(await query.ToListAsync());
    }

    /// <summary>Карточка запчасти вместе с историей операций.</summary>
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var part = await db.Parts.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id);
        if (part is null) return NotFound();
        var history = await db.Movements.AsNoTracking().Where(m => m.PartId == id).OrderByDescending(m => m.Id)
            .Select(m => new { m.Id, m.Kind, m.Qty, m.Comment, m.CreatedAt, UserName = m.User != null ? m.User.FullName : null })
            .ToListAsync();
        return Ok(new { part, history });
    }

    [HttpPost]
    public async Task<IActionResult> Create(PartDto d)
    {
        var errors = Validate(d, isNew: true);
        if (errors.Count > 0) return BadRequest(new { errors });

        var part = new Part();
        Apply(part, d);
        part.Quantity = d.Quantity ?? 0;
        db.Parts.Add(part);
        if (part.Quantity > 0)  // начальный остаток тоже попадает в журнал, чтобы журнал сходился с остатком
            db.Movements.Add(new Movement { Part = part, Kind = "in", Qty = part.Quantity, Comment = "Начальный остаток", UserId = CurrentUserId });
        return await Save() ?? Ok(part);
    }

    /// <summary>Изменение карточки. Остаток здесь не меняется — только приходом и выдачей.</summary>
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, PartDto d)
    {
        var part = await db.Parts.FindAsync(id);
        if (part is null) return NotFound();
        var errors = Validate(d, isNew: false);
        if (errors.Count > 0) return BadRequest(new { errors });

        Apply(part, d);
        part.UpdatedAt = DateTime.UtcNow;
        return await Save() ?? Ok(part);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var deleted = await db.Parts.Where(p => p.Id == id).ExecuteDeleteAsync();  // операции удалятся каскадом
        return deleted == 0 ? NotFound() : Ok();
    }

    /// <summary>Приход (kind = in) или выдача (kind = out).</summary>
    [HttpPost("{id:int}/move")]
    public async Task<IActionResult> Move(int id, MoveDto d)
    {
        var comment = (d.Comment ?? "").Trim();
        if (comment.Length > 200) comment = comment[..200];
        if (d.Kind is not ("in" or "out") || d.Qty <= 0)
            return BadRequest(new { errors = new[] { "Количество должно быть целым числом больше нуля." } });
        if (d.Kind == "out" && comment.Length == 0)
            return BadRequest(new { errors = new[] { "Для выдачи укажите, кому / на какую машину выдано." } });

        var delta = d.Kind == "in" ? d.Qty : -d.Qty;
        await using var tx = await db.Database.BeginTransactionAsync();
        // Проверка остатка прямо в UPDATE: в минус не уйдём даже при одновременной выдаче двумя кладовщиками.
        var updated = await db.Parts.Where(p => p.Id == id && p.Quantity + delta >= 0)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.Quantity, p => p.Quantity + delta)
                                      .SetProperty(p => p.UpdatedAt, DateTime.UtcNow));
        if (updated == 0)
        {
            var part = await db.Parts.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id);
            return part is null
                ? NotFound()
                : BadRequest(new { errors = new[] { $"Недостаточно на складе: в наличии {part.Quantity} {part.Unit}." } });
        }
        db.Movements.Add(new Movement { PartId = id, Kind = d.Kind, Qty = d.Qty, Comment = comment, UserId = CurrentUserId });
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Ok();
    }

    static List<string> Validate(PartDto d, bool isNew)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(d.Article)) errors.Add("Укажите артикул.");
        if (string.IsNullOrWhiteSpace(d.Name)) errors.Add("Укажите наименование.");
        if (!SeedData.Categories.Contains(d.Category)) errors.Add("Выберите категорию из списка.");
        if (!SeedData.Units.Contains(d.Unit)) errors.Add("Выберите единицу измерения.");
        if (d.Price is null or < 0) errors.Add("Цена: введите неотрицательное число.");
        if (d.MinQty is null or < 0) errors.Add("Минимальный остаток: введите неотрицательное целое число.");
        if (isNew && d.Quantity is < 0) errors.Add("Начальный остаток не может быть отрицательным.");
        if ((d.Article?.Length ?? 0) > 60 || (d.Name?.Length ?? 0) > 150 || (d.Machine?.Length ?? 0) > 100
            || (d.Brand?.Length ?? 0) > 60 || (d.Location?.Length ?? 0) > 20)
            errors.Add("Слишком длинное значение в одном из полей.");
        return errors;
    }

    static void Apply(Part p, PartDto d)
    {
        p.Article = d.Article!.Trim();
        p.Name = d.Name!.Trim();
        p.Category = d.Category!;
        p.Machine = (d.Machine ?? "").Trim();
        p.Brand = (d.Brand ?? "").Trim();
        p.Unit = d.Unit!;
        p.Location = (d.Location ?? "").Trim();
        p.Price = Math.Round(d.Price!.Value, 2);
        p.MinQty = d.MinQty!.Value;
    }

    /// <summary>Сохраняет изменения; null — успех, иначе ответ с ошибкой (дубликат артикула).</summary>
    async Task<IActionResult?> Save()
    {
        try { await db.SaveChangesAsync(); return null; }
        catch (DbUpdateException) { return BadRequest(new { errors = new[] { "Запчасть с таким артикулом уже есть." } }); }
    }
}
