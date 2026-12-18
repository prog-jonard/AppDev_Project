using BaonWise.Models.ViewModels;

namespace BaonWise.Services.Finance;

/// <summary>Database-backed replacement for IMockFinanceService. Every call is scoped to one user.</summary>
public interface IFinanceService
{
    Task<DashboardViewModel> GetDashboardAsync(Guid userId);
    Task<TransactionItemViewModel> AddTransactionAsync(Guid userId, AddTransactionInputModel input);
    Task<TransactionItemViewModel?> UpdateTransactionAsync(Guid userId, Guid transactionId, AddTransactionInputModel input);
    Task<bool> DeleteTransactionAsync(Guid userId, Guid transactionId);
}
