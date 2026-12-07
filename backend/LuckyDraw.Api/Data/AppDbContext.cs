using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace LuckyDraw.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<int>, int>(options)
{
    public DbSet<District> Districts => Set<District>();
    public DbSet<UserDistrict> UserDistricts => Set<UserDistrict>();
    public DbSet<Event> Events => Set<Event>();
    public DbSet<Participant> Participants => Set<Participant>();
    public DbSet<Draw> Draws => Set<Draw>();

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
        b.Entity<Event>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(200);
            e.HasOne<District>().WithMany().HasForeignKey(x => x.DistrictId).OnDelete(DeleteBehavior.Restrict);
        });
        b.Entity<Participant>(e =>
        {
            e.Property(x => x.DisplayId).HasMaxLength(40);
            e.Property(x => x.Name).HasMaxLength(200);
            e.Property(x => x.MobileHash).HasMaxLength(64);
            e.HasIndex(x => new { x.EventId, x.DisplayId }).IsUnique();
            e.HasOne<Event>().WithMany().HasForeignKey(x => x.EventId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<Draw>(e =>
        {
            e.Property(x => x.PoolHash).HasMaxLength(64);
            // The "never wins twice" rule, enforced by the database itself: a participant can hold
            // at most one non-void draw per event, even if two spins race each other.
            // MySQL has no filtered index, so a stored column is NULL for void draws (NULLs never clash in a unique index).
            e.Property(x => x.ActiveParticipantId).HasComputedColumnSql("(case when `Status` <> 2 then `ParticipantId` end)", stored: true);
            e.HasIndex(x => new { x.EventId, x.ActiveParticipantId }).IsUnique();
            e.HasOne<Event>().WithMany().HasForeignKey(x => x.EventId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<Participant>().WithMany().HasForeignKey(x => x.ParticipantId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
