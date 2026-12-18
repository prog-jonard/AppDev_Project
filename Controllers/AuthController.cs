using System.Security.Claims;
using BaonWise.Extensions;
using BaonWise.Models.Auth;
using BaonWise.Models.Entities;
using BaonWise.Services.Auth;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BaonWise.Controllers;

/// <summary>JSON endpoints used by the Login / Register pages (fetch + antiforgery header).</summary>
[AutoValidateAntiforgeryToken]
public class AuthController : Controller
{
    private readonly IAuthService _auth;

    public AuthController(IAuthService auth) => _auth = auth;

    [HttpPost, AllowAnonymous]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        var result = await _auth.RegisterAsync(request);
        if (!result.Succeeded) return BadRequest(Failure(result));

        // Sign in right away so the onboarding step (profile setup) is authenticated.
        await SignInAsync(result.Value!, rememberMe: true);
        return Ok(new { success = true, firstName = result.Value!.FirstName });
    }

    [HttpPost, AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var result = await _auth.LoginAsync(request);
        if (!result.Succeeded) return BadRequest(Failure(result));

        await SignInAsync(result.Value!, request.RememberMe);
        return Ok(new { success = true, redirectUrl = Url.Action("Index", "Home") });
    }

    [HttpPost, Authorize]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Ok(new { success = true, redirectUrl = Url.Action("Login", "Home") });
    }

    [HttpPost, Authorize]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
    {
        var result = await _auth.UpdateProfileAsync(User.GetUserId(), request);
        if (!result.Succeeded) return BadRequest(Failure(result));

        // Refresh the cookie so the display name stays current.
        await SignInAsync(result.Value!, rememberMe: true);
        return Ok(new { success = true, redirectUrl = Url.Action("Index", "Home") });
    }

    private async Task SignInAsync(User user, bool rememberMe)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Name, user.FullName)
        };
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity),
            new AuthenticationProperties
            {
                IsPersistent = rememberMe,
                ExpiresUtc = DateTimeOffset.UtcNow.AddDays(rememberMe ? 14 : 1)
            });
    }

    private static object Failure(ServiceResult<User> result) => new
    {
        success = false,
        message = result.Errors.TryGetValue(ServiceResult<User>.FormKey, out var m) ? m : "Please fix the highlighted fields.",
        errors = result.Errors
    };
}
