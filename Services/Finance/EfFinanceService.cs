using BaonWise.Data;
using BaonWise.Models.Entities;
using BaonWise.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace BaonWise.Services.Finance;

public class EfFinanceService : IFinanceService
{
    private readonly AppDbContext _db;

    public EfFinanceService(AppDbContext db) => _db = db;

    public async Task<DashboardViewModel> GetDashboardAsync(Guid userId)
    {
        var user = await _db.Users.AsNoTracking().FirstAsync(u => u.Id == userId);
        var transactions = await _db.Transactions.AsNoTracking()
            .Where(t => t.UserId == userId)
            .ToListAsync();

        return DashboardBuilder.Build(user, transactions);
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

        // A subclass cannot change its own type, so switching income <-> expense replaces the row.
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
