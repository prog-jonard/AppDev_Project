namespace BaonWise.Models.Auth;

public class RegisterRequest
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string ConfirmPassword { get; set; } = string.Empty;
}

public class LoginRequest
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public bool RememberMe { get; set; }
}

public class UpdateProfileRequest
{
    public string PreferredName { get; set; } = string.Empty;
    public string AccountType { get; set; } = "Student";
    public string? School { get; set; }
    public string? Course { get; set; }
    public string? YearLevel { get; set; }
    public string? Occupation { get; set; }
    public string? IncomeSource { get; set; }
    public string IncomeFrequency { get; set; } = "weekly";
    public string CurrencyCode { get; set; } = "PHP";
    public decimal WeeklyAllowance { get; set; }
    public decimal MonthlyBudgetLimit { get; set; }
    public List<int> SchoolDays { get; set; } = new();
}
