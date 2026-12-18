using BaonWise.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace BaonWise.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Transaction> Transactions => Set<Transaction>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.Email).IsRequired().HasMaxLength(254);
            e.Property(u => u.PasswordHash).IsRequired().HasMaxLength(256);
            e.Property(u => u.FirstName).IsRequired().HasMaxLength(50);
            e.Property(u => u.LastName).IsRequired().HasMaxLength(50);
            e.Property(u => u.MobileNumber).HasMaxLength(30);
            e.Property(u => u.AccountType).HasMaxLength(40);
            e.Property(u => u.School).HasMaxLength(100);
            e.Property(u => u.Course).HasMaxLength(80);
            e.Property(u => u.YearLevel).HasMaxLength(30);
            e.Property(u => u.Occupation).HasMaxLength(80);
            e.Property(u => u.IncomeSource).HasMaxLength(80);
            e.Property(u => u.IncomeFrequency).HasMaxLength(20);
            e.Property(u => u.CurrencyCode).HasMaxLength(3);
            e.Property(u => u.SchoolDaysCsv).HasMaxLength(20);
            e.Property(u => u.WeeklyAllowance).HasPrecision(18, 2);
            e.Property(u => u.MonthlyBudgetLimit).HasPrecision(18, 2);

            e.HasMany(u => u.Transactions)
             .WithOne(t => t.User)
             .HasForeignKey(t => t.UserId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        // Table-per-hierarchy: one "Transactions" table, a "Kind" column tells Income from Expense.
        modelBuilder.Entity<Transaction>(e =>
        {
            e.HasDiscriminator<string>("Kind")
             .HasValue<IncomeTransaction>("income")
             .HasValue<ExpenseTransaction>("expense");

            e.Property(t => t.Description).IsRequired().HasMaxLength(120);
            e.Property(t => t.Category).IsRequired().HasMaxLength(60);
            e.Property(t => t.Notes).HasMaxLength(200);
            e.Property(t => t.Amount).HasPrecision(18, 2);
            e.HasIndex(t => new { t.UserId, t.Date });
        });
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        TouchModifiedEntities();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        TouchModifiedEntities();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private void TouchModifiedEntities()
    {
        foreach (var entry in ChangeTracker.Entries<BaseEntity>().Where(e => e.State == EntityState.Modified))
            entry.Entity.Touch();
    }
}
