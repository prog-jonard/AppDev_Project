using BaonWise.Models.Entities;
using BaonWise.Services;
using BaonWise.Services.Finance;
using NUnit.Framework;

namespace BaonWise.Tests;

public class FinanceRulesTests
{
    [Test]
    public void Reserve_TenPercentOfAllowance_ReturnsThatAmount()
    {
        var reserved = GuaranteedSavingsCalculator.Reserve(1500m, 10m);

        Assert.That(reserved, Is.EqualTo(150m));
    }

    [Test]
    public void Reserve_ZeroAllowance_ReturnsZero()
    {
        var reserved = GuaranteedSavingsCalculator.Reserve(0m, 10m);

        Assert.That(reserved, Is.EqualTo(0m));
    }

    [Test]
    public void Reserve_PercentAboveEighty_ClampsToEighty()
    {
        var reserved = GuaranteedSavingsCalculator.Reserve(1000m, 150m);

        Assert.That(reserved, Is.EqualTo(800m));
    }

    [Test]
    public void Summarize_SeparatesWeeklyExpensesFromLaterOnes()
    {
        var userId = Guid.NewGuid();
        var transactions = new List<Transaction>
        {
            Transaction.Create(TransactionType.Expense, userId, "Lunch", 100m, "Food", new DateTime(2026, 12, 16), null),
            Transaction.Create(TransactionType.Expense, userId, "January", 50m, "Food", new DateTime(2026, 1, 5), null),
            Transaction.Create(TransactionType.Income, userId, "Baon", 1500m, "Allowance", new DateTime(2026, 12, 15), null)
        };

        var weekly = SpendingSummaryCalculator.Summarize(transactions, new DateTime(2026, 12, 14), new DateTime(2026, 12, 20), "Weekly");
        var annual = SpendingSummaryCalculator.Summarize(transactions, new DateTime(2026, 1, 1), new DateTime(2026, 12, 31), "Annual");

        Assert.That(weekly.Expenses, Is.EqualTo(100m));
        Assert.That(weekly.Income, Is.EqualTo(1500m));
        Assert.That(annual.Expenses, Is.EqualTo(150m));
    }

    [Test]
    public void Summarize_EmptyList_ReturnsZeros()
    {
        var summary = SpendingSummaryCalculator.Summarize(Array.Empty<Transaction>(), DateTime.Today, DateTime.Today, "Weekly");

        Assert.That(summary.Income, Is.EqualTo(0m));
        Assert.That(summary.Expenses, Is.EqualTo(0m));
        Assert.That(summary.ExpenseCount, Is.EqualTo(0));
    }

    [Test]
    public void EvaluateBudgetStatus_OverBudget_IsDanger()
    {
        var (tone, label) = FinanceGuidanceCalculator.EvaluateBudgetStatus(1200m, 1000m);

        Assert.That(tone, Is.EqualTo("danger"));
        Assert.That(label, Is.EqualTo("Over Budget"));
    }

    [Test]
    public void Plan_DailyReminderWithoutMobile_SkipsSms()
    {
        var alerts = SpendingAlertPlanner.Plan(new AlertPlanInput
        {
            Today = new DateTime(2026, 12, 18),
            SafeDailyLimit = 200m,
            DailyReminderEnabled = true,
            PushAlertsEnabled = true,
            SmsAlertsEnabled = true,
            MobileNumber = ""
        });

        Assert.That(alerts.Select(a => a.Channel), Is.EquivalentTo(new[] { "InApp", "Push" }));
    }

    [Test]
    public void Plan_OverDailyLimitWithMobile_IncludesSms()
    {
        var alerts = SpendingAlertPlanner.Plan(new AlertPlanInput
        {
            Today = new DateTime(2026, 12, 18),
            SafeDailyLimit = 100m,
            SpentToday = 150m,
            DailyReminderEnabled = false,
            PushAlertsEnabled = true,
            SmsAlertsEnabled = true,
            MobileNumber = "09171234567"
        });

        Assert.That(alerts.Any(a => a.Channel == "Sms" && a.Category == "spending"), Is.True);
    }

    [Test]
    public void Create_ZeroAmount_Throws()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            Transaction.Create(TransactionType.Expense, Guid.NewGuid(), "Snack", 0m, "Food", DateTime.Today, null));
    }
}
