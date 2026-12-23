using Microsoft.EntityFrameworkCore;

namespace SkladApi;

public class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Part> Parts => Set<Part>();
    public DbSet<Movement> Movements => Set<Movement>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().HasIndex(u => u.Login).IsUnique();

        b.Entity<Part>().HasIndex(p => p.Article).IsUnique();
        b.Entity<Part>().Property(p => p.Price).HasPrecision(12, 2);
        b.Entity<Part>().ToTable(t =>
        {
            t.HasCheckConstraint("ck_parts_quantity", "\"Quantity\" >= 0");
            t.HasCheckConstraint("ck_parts_min_qty", "\"MinQty\" >= 0");
            t.HasCheckConstraint("ck_parts_price", "\"Price\" >= 0");
        });

        b.Entity<Movement>().ToTable(t =>
        {
            t.HasCheckConstraint("ck_movements_kind", "\"Kind\" IN ('in', 'out')");
            t.HasCheckConstraint("ck_movements_qty", "\"Qty\" > 0");
        });
        b.Entity<Movement>().HasOne(m => m.Part).WithMany().OnDelete(DeleteBehavior.Cascade);
        b.Entity<Movement>().HasOne(m => m.User).WithMany().OnDelete(DeleteBehavior.SetNull);
    }
}
