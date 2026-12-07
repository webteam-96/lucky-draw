using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LuckyDraw.Api.Data;

/// Applies migrations, creates roles, and creates the first Super Admin from config
/// (Seed:SuperAdmin:Email/Password, from user-secrets or env vars, never the repo).
/// Seed:Demo:Password also adds demo districts 3011/3170 and a District Admin for 3170.
/// Existing users are never modified, so a changed password is never overwritten.
public static class Seeder
{
    public const string DemoAdminEmail = "district3170@demo.local";

    public static async Task RunAsync(IServiceProvider root)
    {
        using var scope = root.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<AppDbContext>();
        var cfg = sp.GetRequiredService<IConfiguration>();
        var users = sp.GetRequiredService<UserManager<AppUser>>();
        var roles = sp.GetRequiredService<RoleManager<IdentityRole<int>>>();

        await db.Database.MigrateAsync();

        foreach (var r in new[] { Roles.SuperAdmin, Roles.DistrictAdmin })
            if (!await roles.RoleExistsAsync(r))
                await roles.CreateAsync(new IdentityRole<int>(r));

        var email = cfg["Seed:SuperAdmin:Email"];
        var password = cfg["Seed:SuperAdmin:Password"];
        if (!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(password))
            await EnsureUser(users, email, password, cfg["Seed:SuperAdmin:Name"] ?? "Super Admin", Roles.SuperAdmin);

        var demoPassword = cfg["Seed:Demo:Password"];
        if (string.IsNullOrWhiteSpace(demoPassword)) return;

        foreach (var (code, name) in new[] { ("3011", "Rotary District 3011"), ("3170", "Rotary District 3170") })
            if (!await db.Districts.AnyAsync(d => d.Code == code))
                db.Districts.Add(new District { Code = code, Name = name });
        await db.SaveChangesAsync();

        if (!await db.Events.AnyAsync())
        {
            db.Events.Add(new Event { DistrictId = (await db.Districts.SingleAsync(d => d.Code == "3170")).Id, Name = "68th District Conference 2026-27" });
            await db.SaveChangesAsync();
        }

        var admin = await EnsureUser(users, DemoAdminEmail, demoPassword, "District 3170 Admin", Roles.DistrictAdmin);
        var d3170 = await db.Districts.SingleAsync(d => d.Code == "3170");
        if (!await db.UserDistricts.AnyAsync(x => x.UserId == admin.Id && x.DistrictId == d3170.Id))
        {
            db.UserDistricts.Add(new UserDistrict { UserId = admin.Id, DistrictId = d3170.Id });
            await db.SaveChangesAsync();
        }
    }

    private static async Task<AppUser> EnsureUser(UserManager<AppUser> users, string email, string password, string name, string role)
    {
        var user = await users.FindByEmailAsync(email);
        if (user is not null) return user;

        user = new AppUser { UserName = email, Email = email, Name = name, EmailConfirmed = true };
        var result = await users.CreateAsync(user, password);
        if (!result.Succeeded)
            throw new InvalidOperationException($"Seeding {email} failed: {string.Join("; ", result.Errors.Select(e => e.Description))}");
        await users.AddToRoleAsync(user, role);
        return user;
    }
}
