using System.Net.Http.Json;
using LuckyDraw.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LuckyDraw.Api.Tests;

/// Hosts the real API on a throwaway LocalDB database, dropped when the test class finishes.
public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string SuperEmail = "super@test.local";
    public const string SuperPassword = "Super#Pass123";
    public const string DemoAdminEmail = "district3170@demo.local";
    public const string DemoPassword = "Demo#Pass123";
    public const string AllowedOrigin = "http://allowed.test";

    private readonly string _db = $"LuckyDraw_Test_{Guid.NewGuid():N}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration(c => c.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = $@"Server=(localdb)\MSSQLLocalDB;Database={_db};Trusted_Connection=True;TrustServerCertificate=True",
            ["Seed:SuperAdmin:Email"] = SuperEmail,
            ["Seed:SuperAdmin:Password"] = SuperPassword,
            ["Seed:SuperAdmin:Name"] = "Test Super",
            ["Seed:Demo:Password"] = DemoPassword,
            ["Cors:Origins:0"] = AllowedOrigin,
        }));
    }

    public HttpClient NewClient() =>
        CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost"), HandleCookies = true });

    public async Task<HttpClient> LoginAs(string email, string password)
    {
        var c = NewClient();
        var r = await c.PostAsJsonAsync("/api/auth/login", new { email, password });
        r.EnsureSuccessStatusCode();
        return c;
    }

    /// Creates a plain district admin with no districts, for tests that must not disturb seeded users.
    public async Task<string> CreateUser(string password)
    {
        using var scope = Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        var email = $"u{Guid.NewGuid():N}@test.local";
        var u = new AppUser { UserName = email, Email = email, Name = "Temp", EmailConfirmed = true };
        (await users.CreateAsync(u, password)).Succeeded.ShouldBeTrue();
        await users.AddToRoleAsync(u, Roles.DistrictAdmin);
        return email;
    }

    public Task InitializeAsync() => Task.CompletedTask;

    async Task IAsyncLifetime.DisposeAsync()
    {
        using (var scope = Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureDeletedAsync();
        await base.DisposeAsync();
    }
}

internal static class Should
{
    public static void ShouldBeTrue(this bool v) => Assert.True(v);
}
