using BaonWise.Models.ViewModels;

namespace BaonWise.Services.Finance;

/// <summary>Database-backed finance operations. Every call is scoped to one user.</summary>
public interface IFinanceService
{
    Task<DashboardViewModel?> GetDashboardAsync(Guid userId);
    Task<TransactionItemViewModel> AddTransactionAsync(Guid userId, AddTransactionInputModel input);
    Task<TransactionItemViewModel?> UpdateTransactionAsync(Guid userId, Guid transactionId, AddTransactionInputModel input);
    Task<bool> DeleteTransactionAsync(Guid userId, Guid transactionId);
    Task UpdateBudgetAsync(Guid userId, decimal weeklyAllowance, decimal monthlyBudgetLimit, IReadOnlyList<int> schoolDays);
    Task SetGuaranteedSavingsAsync(Guid userId, decimal percent);
    Task SetAlertPreferencesAsync(Guid userId, string? mobileNumber, bool dailyReminder, bool smsAlerts, bool pushAlerts);
    Task<bool> MarkNotificationReadAsync(Guid userId, Guid notificationId);
    Task<bool> DeleteNotificationAsync(Guid userId, Guid notificationId);
}
