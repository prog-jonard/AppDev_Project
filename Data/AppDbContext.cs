using BaonWise.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace BaonWise.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Transaction> Transactions => Set<Transaction>();
    public DbSet<BudgetNotification> BudgetNotifications => Set<BudgetNotification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.Email).IsRequired().HasMaxLength(254);
            e.Property(u => u.PasswordHash).IsRequired().HasMaxLength(256);
            e.Property(u => u.PasswordResetTokenHash).HasMaxLength(128);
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
            e.Property(u => u.GuaranteedSavingsPercent).HasPrecision(5, 2).HasDefaultValue(10m);
            e.Property(u => u.DailyReminderEnabled).HasDefaultValue(true);
            e.Property(u => u.PushAlertsEnabled).HasDefaultValue(true);

            e.HasMany(u => u.Transactions)
             .WithOne(t => t.User)
             .HasForeignKey(t => t.UserId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasMany<BudgetNotification>()
             .WithOne(n => n.User)
             .HasForeignKey(n => n.UserId)
             .OnDelete(DeleteBehavior.Cascade);

            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_Users_WeeklyAllowance_NonNegative", "[WeeklyAllowance] >= 0");
                t.HasCheckConstraint("CK_Users_MonthlyBudgetLimit_NonNegative", "[MonthlyBudgetLimit] >= 0");
                t.HasCheckConstraint("CK_Users_GuaranteedSavingsPercent_Range", "[GuaranteedSavingsPercent] >= 0 AND [GuaranteedSavingsPercent] <= 80");
            });
        });

        modelBuilder.Entity<BudgetNotification>(e =>
        {
            e.Property(n => n.DedupKey).IsRequired().HasMaxLength(80);
            e.Property(n => n.Channel).IsRequired().HasMaxLength(20);
            e.Property(n => n.Category).IsRequired().HasMaxLength(40);
            e.Property(n => n.Title).IsRequired().HasMaxLength(80);
            e.Property(n => n.Message).IsRequired().HasMaxLength(300);
            e.HasIndex(n => new { n.UserId, n.DedupKey }).IsUnique();
            e.ToTable(t => t.HasCheckConstraint("CK_BudgetNotifications_Channel", "[Channel] IN ('InApp', 'Push', 'Sms')"));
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
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_Transactions_Amount_Positive", "[Amount] > 0");
                t.HasCheckConstraint("CK_Transactions_Kind", "[Kind] IN ('income', 'expense')");
            });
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
