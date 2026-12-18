using System.Diagnostics;
using BaonWise.Extensions;
using BaonWise.Models;
using BaonWise.Models.ViewModels;
using BaonWise.Services.Finance;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BaonWise.Controllers;

[Authorize]
public class HomeController : Controller
{
    private readonly IFinanceService _financeService;

    public HomeController(IFinanceService financeService)
    {
        _financeService = financeService;
    }

    private Guid CurrentUserId => User.GetUserId();

    public async Task<IActionResult> Index()
    {
        ViewData["ActiveNav"] = "Home";
        ViewData["Breadcrumb"] = "Home";
        return View(await _financeService.GetDashboardAsync(CurrentUserId));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> AddTransaction([FromBody] AddTransactionInputModel input)
    {
        if (!ModelState.IsValid)
            return BadRequest(new { success = false, message = "Please complete all required fields with valid values." });

        var created = await _financeService.AddTransactionAsync(CurrentUserId, input);
        var dashboard = await _financeService.GetDashboardAsync(CurrentUserId);
        return Ok(new { success = true, transaction = created, dashboard });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateTransaction(Guid id, [FromBody] AddTransactionInputModel input)
    {
        if (!ModelState.IsValid)
            return BadRequest(new { success = false, message = "Please complete all required fields with valid values." });

        var updated = await _financeService.UpdateTransactionAsync(CurrentUserId, id, input);
        if (updated == null) return NotFound(new { success = false, message = "Transaction not found." });

        var dashboard = await _financeService.GetDashboardAsync(CurrentUserId);
        return Ok(new { success = true, transaction = updated, dashboard });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteTransaction(Guid id)
    {
        var deleted = await _financeService.DeleteTransactionAsync(CurrentUserId, id);
        if (!deleted) return NotFound(new { success = false, message = "Transaction not found." });

        var dashboard = await _financeService.GetDashboardAsync(CurrentUserId);
        return Ok(new { success = true, dashboard });
    }

    public async Task<IActionResult> WeeklyBudget()
    {
        ViewData["ActiveNav"] = "WeeklyBudget";
        ViewData["Breadcrumb"] = "Weekly Budget";
        return View(await _financeService.GetDashboardAsync(CurrentUserId));
    }

    public async Task<IActionResult> Transactions()
    {
        ViewData["ActiveNav"] = "Transactions";
        ViewData["Breadcrumb"] = "Transactions";
        return View(await _financeService.GetDashboardAsync(CurrentUserId));
    }

    public async Task<IActionResult> BudgetsGoals()
    {
        ViewData["ActiveNav"] = "BudgetsGoals";
        ViewData["Breadcrumb"] = "Budgets & Goals";
        return View(await _financeService.GetDashboardAsync(CurrentUserId));
    }

    public async Task<IActionResult> Analytics()
    {
        ViewData["ActiveNav"] = "Analytics";
        ViewData["Breadcrumb"] = "Analytics";
        return View(await _financeService.GetDashboardAsync(CurrentUserId));
    }

    public async Task<IActionResult> Settings()
    {
        ViewData["ActiveNav"] = "Settings";
        ViewData["Breadcrumb"] = "Settings";
        return View(await _financeService.GetDashboardAsync(CurrentUserId));
    }

    [AllowAnonymous]
    public IActionResult Login()
    {
        if (User.Identity?.IsAuthenticated == true) return RedirectToAction(nameof(Index));
        ViewData["ActiveNav"] = "Login";
        ViewData["Breadcrumb"] = "Log In";
        return View();
    }

    [AllowAnonymous]
    public IActionResult Register()
    {
        if (User.Identity?.IsAuthenticated == true) return RedirectToAction(nameof(Index));
        ViewData["ActiveNav"] = "Register";
        ViewData["Breadcrumb"] = "Create Account";
        return View();
    }

    [AllowAnonymous]
    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }
}
