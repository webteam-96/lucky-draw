using System.Security.Claims;
using LuckyDraw.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LuckyDraw.Api.Districts;

[ApiController]
[Route("api/districts")]
[Authorize]
public class DistrictsController(AppDbContext db) : ControllerBase
{
    public record DistrictDto(int Id, string Code, string Name);

    /// Super Admin: every district. District Admin: only the districts assigned to them.
    [HttpGet]
    public async Task<List<DistrictDto>> List()
    {
        var q = db.Districts.AsQueryable();
        if (!User.IsInRole(Roles.SuperAdmin))
        {
            var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            q = q.Where(d => db.UserDistricts.Any(x => x.DistrictId == d.Id && x.UserId == userId));
        }
        return await q.OrderBy(d => d.Code).Select(d => new DistrictDto(d.Id, d.Code, d.Name)).ToListAsync();
    }
}
