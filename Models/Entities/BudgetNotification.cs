namespace BaonWise.Models.Entities;

/// <summary>
/// One stored spending alert. Channel is InApp, Push, or Sms.
/// DedupKey stops the same reminder from being inserted again on every page load.
/// </summary>
public class BudgetNotification : BaseEntity
{
    private BudgetNotification() { }

    public Guid UserId { get; private set; }
    public User? User { get; private set; }
    public string DedupKey { get; private set; } = string.Empty;
    public string Channel { get; private set; } = "InApp";
    public string Category { get; private set; } = string.Empty;
    public string Title { get; private set; } = string.Empty;
    public string Message { get; private set; } = string.Empty;
    public bool IsRead { get; private set; }

    public static BudgetNotification Create(Guid userId, string dedupKey, string channel, string category, string title, string message)
    {
        return new BudgetNotification
        {
            UserId = userId,
            DedupKey = dedupKey,
            Channel = channel,
            Category = category,
            Title = title,
            Message = message
        };
    }

    public void MarkRead() => IsRead = true;
}
