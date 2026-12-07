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
