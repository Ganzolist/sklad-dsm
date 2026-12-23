namespace SkladApi;

/// <summary>Сотрудник склада.</summary>
public class User
{
    public int Id { get; set; }
    public string Login { get; set; } = "";
    public string FullName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Запчасть (позиция склада).</summary>
public class Part
{
    public int Id { get; set; }
    public string Article { get; set; } = "";
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public string Machine { get; set; } = "";   // применяемость: на какую технику
    public string Brand { get; set; } = "";
    public string Unit { get; set; } = "шт";
    public int Quantity { get; set; }           // меняется только через приход/выдачу
    public int MinQty { get; set; }             // при остатке <= MinQty нужна закупка
    public decimal Price { get; set; }
    public string Location { get; set; } = "";  // ячейка: стеллаж-полка-место
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Операция по складу: приход (in) или выдача (out).</summary>
public class Movement
{
    public int Id { get; set; }
    public int PartId { get; set; }
    public Part? Part { get; set; }
    public string Kind { get; set; } = "in";
    public int Qty { get; set; }
    public string Comment { get; set; } = "";
    public int? UserId { get; set; }
    public User? User { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
