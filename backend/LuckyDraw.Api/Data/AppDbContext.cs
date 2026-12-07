using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace LuckyDraw.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<int>, int>(options)
{
    public DbSet<District> Districts => Set<District>();
    public DbSet<UserDistrict> UserDistricts => Set<UserDistrict>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.Entity<AppUser>().Property(u => u.Name).HasMaxLength(120);
        b.Entity<District>(e =>
        {
            e.Property(d => d.Code).HasMaxLength(20);
            e.Property(d => d.Name).HasMaxLength(120);
            e.HasIndex(d => d.Code).IsUnique();
        });
        b.Entity<UserDistrict>(e =>
        {
            e.HasKey(x => new { x.UserId, x.DistrictId });
            e.HasOne<AppUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne<District>().WithMany().HasForeignKey(x => x.DistrictId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
