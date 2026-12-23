using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace SkladApi.Controllers;

/// <summary>Сводка, журнал операций и справочники.</summary>
[ApiController, Route("api")]
public class StockController(AppDb db) : ControllerBase
{
    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard()
    {
        var parts = db.Parts.AsNoTracking();
        var stats = new
        {
            Positions = await parts.CountAsync(),
            Units = await parts.SumAsync(p => (int?)p.Quantity) ?? 0,
            Value = await parts.SumAsync(p => (decimal?)(p.Quantity * p.Price)) ?? 0,
            Low = await parts.CountAsync(p => p.Quantity <= p.MinQty),
            Empty = await parts.CountAsync(p => p.Quantity == 0),
        };
        var low = await parts.Where(p => p.Quantity <= p.MinQty).OrderBy(p => p.Quantity).ThenBy(p => p.Name).Take(10).ToListAsync();
        var byCategory = await parts.GroupBy(p => p.Category)
            .Select(g => new { Category = g.Key, Count = g.Count(), Value = g.Sum(p => p.Quantity * p.Price) })
            .OrderByDescending(x => x.Value).ToListAsync();
        var recent = await Journal(null, null, 8);
        return Ok(new { stats, low, byCategory, recent });
    }

    [HttpGet("movements")]
    public async Task<IActionResult> Movements(string? kind, string? q) => Ok(await Journal(kind, q, 500));

    [HttpGet("meta")]
    public async Task<IActionResult> Meta() => Ok(new
    {
        categories = SeedData.Categories,
        units = SeedData.Units,
        machines = await db.Parts.Where(p => p.Machine != "").Select(p => p.Machine).Distinct().OrderBy(m => m).ToListAsync(),
    });

    async Task<List<MovementRow>> Journal(string? kind, string? q, int limit)
    {
        var query = db.Movements.AsNoTracking();
        if (kind is "in" or "out") query = query.Where(m => m.Kind == kind);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var pattern = "%" + q.Trim() + "%";
            query = query.Where(m => EF.Functions.ILike(m.Part!.Name, pattern) || EF.Functions.ILike(m.Part.Article, pattern)
                                  || EF.Functions.ILike(m.Comment, pattern));
        }
        return await query.OrderByDescending(m => m.Id).Take(limit)
            .Select(m => new MovementRow(m.Id, m.PartId, m.Part!.Name, m.Part.Article, m.Part.Unit, m.Kind, m.Qty,
                                         m.Comment, m.CreatedAt, m.User != null ? m.User.FullName : null))
            .ToListAsync();
    }

    public record MovementRow(int Id, int PartId, string Name, string Article, string Unit, string Kind, int Qty,
                              string Comment, DateTime CreatedAt, string? UserName);
}
