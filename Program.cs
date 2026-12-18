using BaonWise.Data;
using BaonWise.Services.Auth;
using BaonWise.Services.Email;
using BaonWise.Services.Finance;
using BaonWise.Services.Security;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllersWithViews();

// SQL Server LocalDB. In SSMS connect to (localdb)\MSSQLLocalDB and open database BaonWise.
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")
                          ?? "Server=(localdb)\\MSSQLLocalDB;Database=BaonWise;Trusted_Connection=True;MultipleActiveResultSets=true"));

// ---- Authentication (cookie based) ----
builder.Services.AddAuthentication(Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/Home/Login";
        options.AccessDeniedPath = "/Home/Login";
        options.Cookie.Name = "BaonWise.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.SlidingExpiration = true;
    });
builder.Services.AddAuthorization();

// fetch() sends the antiforgery token in this header (see wwwroot/js/baonwise-auth.js)
builder.Services.AddAntiforgery(options => options.HeaderName = "RequestVerificationToken");

// ---- Dependency injection: program against interfaces ----
builder.Services.Configure<EmailSettings>(builder.Configuration.GetSection("Email"));
builder.Services.AddSingleton<IEmailSender, GmailEmailSender>();
builder.Services.AddSingleton<IPasswordHasher, Pbkdf2PasswordHasher>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IFinanceService, EfFinanceService>();

var app = builder.Build();

// Apply any pending migrations on startup (creates the database on first run).
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (db.Database.GetMigrations().Any())
        db.Database.Migrate();        // normal path once you have run: dotnet ef migrations add InitialCreate
    else
        db.Database.EnsureCreated();  // fallback so the app still runs before any migration exists
}

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
