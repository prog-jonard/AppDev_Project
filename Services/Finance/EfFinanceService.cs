using BaonWise.Data;
using BaonWise.Models.Entities;
using BaonWise.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace BaonWise.Services.Finance;

public class EfFinanceService : IFinanceService
{
    private readonly AppDbContext _db;

    public EfFinanceService(AppDbContext db) => _db = db;

    public async Task<DashboardViewModel?> GetDashboardAsync(Guid userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return null;

        var transactions = await _db.Transactions.AsNoTracking()
            .Where(t => t.UserId == userId)
            .ToListAsync();

        var draft = DashboardBuilder.Build(user, transactions);
        await SyncAlertsAsync(user, draft);

        var notifications = await _db.BudgetNotifications.AsNoTracking()
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAtUtc)
            .Take(12)
            .ToListAsync();

        return DashboardBuilder.Build(user, transactions, notifications);
    }

    public async Task UpdateBudgetAsync(Guid userId, decimal weeklyAllowance, decimal monthlyBudgetLimit, IReadOnlyList<int> schoolDays)
    {
        var user = await _db.Users.FirstAsync(u => u.Id == userId);
        user.UpdateBudget(weeklyAllowance, monthlyBudgetLimit, schoolDays);
        await _db.SaveChangesAsync();
    }

    public async Task SetGuaranteedSavingsAsync(Guid userId, decimal percent)
    {
        var user = await _db.Users.FirstAsync(u => u.Id == userId);
        user.SetGuaranteedSavingsPercent(percent);
        await _db.SaveChangesAsync();
    }

    public async Task SetAlertPreferencesAsync(Guid userId, string? mobileNumber, bool dailyReminder, bool smsAlerts, bool pushAlerts)
    {
        var user = await _db.Users.FirstAsync(u => u.Id == userId);
        user.SetMobileNumber(mobileNumber);
        if (smsAlerts && string.IsNullOrWhiteSpace(user.MobileNumber))
            throw new InvalidOperationException("Add a mobile number before turning on SMS alerts.");
        user.SetAlertPreferences(dailyReminder, smsAlerts, pushAlerts);
        await _db.SaveChangesAsync();
    }

    public async Task<bool> MarkNotificationReadAsync(Guid userId, Guid notificationId)
    {
        var row = await _db.BudgetNotifications.FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId);
        if (row == null) return false;
        row.MarkRead();
        await _db.SaveChangesAsync();
        return true;
    }

    public async Task<bool> DeleteNotificationAsync(Guid userId, Guid notificationId)
    {
        var row = await _db.BudgetNotifications.FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId);
        if (row == null) return false;
        _db.BudgetNotifications.Remove(row);
        await _db.SaveChangesAsync();
        return true;
    }

    private async Task SyncAlertsAsync(User user, DashboardViewModel draft)
    {
        var planned = SpendingAlertPlanner.Plan(new AlertPlanInput
        {
            Today = DateTime.Today,
            SafeDailyLimit = draft.SpendingGuidance.SafeDailyLimit,
            SpentToday = draft.SpendingGuidance.SpentToday,
            MonthlySpent = draft.MonthlyExpenses,
            MonthlyLimit = user.MonthlyBudgetLimit,
            GuaranteedSavings = draft.GuaranteedSavings.ReservedAmount,
            DailyReminderEnabled = user.DailyReminderEnabled,
            SmsAlertsEnabled = user.SmsAlertsEnabled,
            PushAlertsEnabled = user.PushAlertsEnabled,
            MobileNumber = user.MobileNumber
        });

        if (planned.Count == 0) return;

        var keys = planned.Select(p => p.DedupKey).ToList();
        var existing = await _db.BudgetNotifications
            .Where(n => n.UserId == user.Id && keys.Contains(n.DedupKey))
            .Select(n => n.DedupKey)
            .ToListAsync();

        foreach (var alert in planned)
        {
            if (existing.Contains(alert.DedupKey)) continue;
            _db.BudgetNotifications.Add(BudgetNotification.Create(
                user.Id, alert.DedupKey, alert.Channel, alert.Category, alert.Title, alert.Message));
        }

        await _db.SaveChangesAsync();
    }

    public async Task<TransactionItemViewModel> AddTransactionAsync(Guid userId, AddTransactionInputModel input)
    {
        var transaction = Transaction.Create(ParseType(input.Type), userId, input.Description,
            input.Amount, input.Category, input.Date, input.Notes);

        _db.Transactions.Add(transaction);
        await _db.SaveChangesAsync();
        return DashboardBuilder.ToViewModel(transaction);
    }

    public async Task<TransactionItemViewModel?> UpdateTransactionAsync(Guid userId, Guid transactionId, AddTransactionInputModel input)
    {
        var existing = await _db.Transactions.FirstOrDefaultAsync(t => t.Id == transactionId && t.UserId == userId);
        if (existing == null) return null;

        var newType = ParseType(input.Type);
        if (existing.Type == newType)
        {
            existing.Update(input.Description, input.Amount, input.Category, input.Date, input.Notes);
            await _db.SaveChangesAsync();
            return DashboardBuilder.ToViewModel(existing);
        }

        var replacement = Transaction.Create(newType, userId, input.Description, input.Amount,
            input.Category, input.Date, input.Notes);
        _db.Transactions.Remove(existing);
        _db.Transactions.Add(replacement);
        await _db.SaveChangesAsync();
        return DashboardBuilder.ToViewModel(replacement);
    }

    public async Task<bool> DeleteTransactionAsync(Guid userId, Guid transactionId)
    {
        var existing = await _db.Transactions.FirstOrDefaultAsync(t => t.Id == transactionId && t.UserId == userId);
        if (existing == null) return false;

        _db.Transactions.Remove(existing);
        await _db.SaveChangesAsync();
        return true;
    }

    private static TransactionType ParseType(string type) =>
        string.Equals(type, "income", StringComparison.OrdinalIgnoreCase) ? TransactionType.Income : TransactionType.Expense;
}
