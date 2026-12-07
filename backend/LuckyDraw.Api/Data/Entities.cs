using Microsoft.AspNetCore.Identity;

namespace LuckyDraw.Api.Data;

public static class Roles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string DistrictAdmin = "DistrictAdmin";
}

public class AppUser : IdentityUser<int>
{
    public string Name { get; set; } = "";
    public bool Active { get; set; } = true;
}

public class District
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
}

/// Which districts a District Admin may work in.
public class UserDistrict
{
    public int UserId { get; set; }
    public int DistrictId { get; set; }
}

public class Event
{
    public int Id { get; set; }
    public int DistrictId { get; set; }
    public string Name { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// One entry in an event's draw. Only what the screen needs is stored: ID and name.
/// MobileHash (SHA-256 of the digits) exists only to spot duplicate registrations.
public class Participant
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public string DisplayId { get; set; } = "";
    public string Name { get; set; } = "";
    public string? MobileHash { get; set; }
}

public enum DrawStatus { Confirmed = 0, Absent = 1, Void = 2 }

/// One spin. Written before the animation starts; never deleted (it is the audit trail).
public class Draw
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public int ParticipantId { get; set; }
    public int OperatorId { get; set; }
    public int PoolSize { get; set; }
    public string PoolHash { get; set; } = "";
    public DrawStatus Status { get; set; }
    public DateTime At { get; set; } = DateTime.UtcNow;
    /// ParticipantId while the draw counts, NULL once voided. Computed by MySQL; backs the "never wins twice" index.
    public int? ActiveParticipantId { get; private set; }
}
