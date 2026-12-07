using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LuckyDraw.Api.Data;

/// Applies migrations, creates roles, and creates the first Super Admin from config
/// (Seed:SuperAdmin:Email/Password, from user-secrets or env vars, never the repo).
/// Seed:District / Seed:Event / Seed:DistrictAdmin set up a live server's district, event and District Admin.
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

        // Live server: one district, its event and its District Admin, all from config.
        var code = cfg["Seed:District:Code"];
        if (!string.IsNullOrWhiteSpace(code))
            await EnsureDistrict(db, users, code, cfg["Seed:District:Name"] ?? $"Rotary District {code}", cfg["Seed:Event:Name"],
                cfg["Seed:DistrictAdmin:Email"], cfg["Seed:DistrictAdmin:Password"], cfg["Seed:DistrictAdmin:Name"] ?? $"District {code} Admin");

        // Dev and tests: districts 3011 + 3170, with a District Admin for 3170.
        var demoPassword = cfg["Seed:Demo:Password"];
        if (string.IsNullOrWhiteSpace(demoPassword)) return;
        if (!await db.Districts.AnyAsync(d => d.Code == "3011"))
        {
            db.Districts.Add(new District { Code = "3011", Name = "Rotary District 3011" });
            await db.SaveChangesAsync();
        }
        await EnsureDistrict(db, users, "3170", "Rotary District 3170", "68th District Conference 2026-27", DemoAdminEmail, demoPassword, "District 3170 Admin");
    }

    /// Creates what is missing; never renames or re-passwords what exists.
    private static async Task EnsureDistrict(AppDbContext db, UserManager<AppUser> users, string code, string name,
        string? eventName, string? adminEmail, string? adminPassword, string adminName)
    {
        var district = await db.Districts.SingleOrDefaultAsync(d => d.Code == code);
        if (district is null)
        {
            db.Districts.Add(district = new District { Code = code, Name = name });
            await db.SaveChangesAsync();
        }

        if (!string.IsNullOrWhiteSpace(eventName) && !await db.Events.AnyAsync(e => e.DistrictId == district.Id && e.Name == eventName))
        {
            db.Events.Add(new Event { DistrictId = district.Id, Name = eventName });
            await db.SaveChangesAsync();
        }

        if (string.IsNullOrWhiteSpace(adminEmail) || string.IsNullOrWhiteSpace(adminPassword)) return;
        var admin = await EnsureUser(users, adminEmail, adminPassword, adminName, Roles.DistrictAdmin);
        if (!await db.UserDistricts.AnyAsync(x => x.UserId == admin.Id && x.DistrictId == district.Id))
        {
            db.UserDistricts.Add(new UserDistrict { UserId = admin.Id, DistrictId = district.Id });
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
