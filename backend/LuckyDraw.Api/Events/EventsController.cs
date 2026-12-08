using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using LuckyDraw.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LuckyDraw.Api.Events;

[ApiController]
[Authorize]
public class EventsController(AppDbContext db, IConfiguration cfg) : ControllerBase
{
    public record CreateEvent(int DistrictId, [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.MaxLength(200)] string Name);
    public record EventDto(int Id, int DistrictId, string DistrictCode, string Name, int Participants, int Remaining, string? DrawKey = null);
    public record Entry(string DisplayId, string Name);
    public record ImportResponse(int RowsRead, int Entries, List<Entry> Sample, List<ImportSkip> Skipped, bool Saved);
    public record WinnerDto(int DrawId, string DisplayId, string Name, int PoolSize);
    public record WinnerRow(int DrawId, string DisplayId, string Name, string Status, DateTime At);

    int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    bool IsSuper => User.IsInRole(Roles.SuperAdmin);

    /// Events the caller may touch. A District Admin only sees events in their districts;
    /// anything else answers 404, so other districts' events are not even confirmed to exist.
    IQueryable<Event> MyEvents() => IsSuper
        ? db.Events
        : db.Events.Where(e => db.UserDistricts.Any(x => x.DistrictId == e.DistrictId && x.UserId == UserId));

    /// The secret in a public draw link (/draw/{id}/{key}): anyone holding it may run that event's draw, without signing in.
    /// ponytail: derived from the DB connection string (secret, stable), so no new column or setting. Changing the DB
    /// password changes every link; set Draw:LinkSecret to pin them, or store a per-event key if links must be revocable.
    string DrawKey(int eventId) => Convert.ToHexString(HMACSHA256.HashData(
        Encoding.UTF8.GetBytes(cfg["Draw:LinkSecret"] ?? cfg.GetConnectionString("Default")!),
        Encoding.UTF8.GetBytes($"draw:{eventId}")))[..32].ToLowerInvariant();

    /// Null when the caller may run this event's draw: a valid link key, or a signed-in admin of its district.
    async Task<IActionResult?> DenyDraw(int id, string? key)
    {
        if (key is not null)
            return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(key), Encoding.UTF8.GetBytes(DrawKey(id)))
                && await db.Events.AnyAsync(e => e.Id == id) ? null : NotFound();
        if (User.Identity?.IsAuthenticated != true) return Unauthorized();
        return await MyEvents().AnyAsync(e => e.Id == id) ? null : NotFound();
    }

    async Task<List<EventDto>> Load(IQueryable<Event> q) =>
        (await Project(q).ToListAsync()).Select(d => d with { DrawKey = DrawKey(d.Id) }).ToList();

    IQueryable<Participant> Eligible(int eventId) =>
        db.Participants.Where(p => p.EventId == eventId
            && !db.Draws.Any(d => d.ParticipantId == p.Id && d.Status != DrawStatus.Void));

    [HttpGet("api/districts/{districtId:int}/events")]
    public async Task<List<EventDto>> ForDistrict(int districtId) =>
        await Load(MyEvents().Where(e => e.DistrictId == districtId).OrderByDescending(e => e.CreatedAt));

    [HttpGet("api/events/{id:int}"), AllowAnonymous]
    public async Task<IActionResult> Get(int id, [FromQuery] string? key) =>
        await DenyDraw(id, key) ?? Ok((await Load(db.Events.Where(e => e.Id == id))).Single());

    [HttpPost("api/events")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<IActionResult> Create(CreateEvent req)
    {
        if (!await db.Districts.AnyAsync(d => d.Id == req.DistrictId)) return BadRequest(new { error = "That district doesn't exist." });
        var ev = new Event { DistrictId = req.DistrictId, Name = req.Name.Trim() };
        db.Events.Add(ev);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = ev.Id }, (await Load(db.Events.Where(e => e.Id == ev.Id))).Single());
    }

    /// dryRun=true: read and report only. dryRun=false: replace the event's list with the file.
    [HttpPost("api/events/{id:int}/participants")]
    [RequestSizeLimit(10_000_000)]
    public async Task<IActionResult> Import(int id, IFormFile file, [FromQuery] bool dryRun = true)
    {
        if (!await MyEvents().AnyAsync(e => e.Id == id)) return NotFound();
        if (!file.FileName.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { error = "Upload the registration report as an Excel (.xlsx) file." });

        await using var stream = file.OpenReadStream();
        var result = ParticipantImporter.Read(stream);
        if (result.Error is not null) return BadRequest(new { error = result.Error });
        if (result.Entries.Count == 0) return BadRequest(new { error = "No names found to import. Check the file has rows under the Name column." });
        if (result.Entries.Count > 20_000) return BadRequest(new { error = "This file has more than 20,000 names. Split it and contact support." });

        if (!dryRun)
        {
            if (await db.Draws.AnyAsync(d => d.EventId == id))
                return Conflict(new { error = "Draws have already started for this event, so the list can't be replaced." });
            await using var tx = await db.Database.BeginTransactionAsync();
            await db.Participants.Where(p => p.EventId == id).ExecuteDeleteAsync();
            db.Participants.AddRange(result.Entries.Select(e => new Participant
                { EventId = id, DisplayId = e.DisplayId, Name = e.Name, MobileHash = e.MobileHash }));
            await db.SaveChangesAsync();
            await tx.CommitAsync();
        }

        return Ok(new ImportResponse(result.RowsRead, result.Entries.Count,
            result.Entries.Take(50).Select(e => new Entry(e.DisplayId, e.Name)).ToList(), result.Skipped, !dryRun));
    }

    /// Names still in the draw: what the reel animates through. ID and name only.
    [HttpGet("api/events/{id:int}/pool"), AllowAnonymous]
    public async Task<IActionResult> Pool(int id, [FromQuery] string? key)
    {
        if (await DenyDraw(id, key) is { } no) return no;
        return Ok(await Eligible(id).OrderBy(p => p.Id).Select(p => new Entry(p.DisplayId, p.Name)).ToListAsync());
    }

    [HttpGet("api/events/{id:int}/winners"), AllowAnonymous]
    public async Task<IActionResult> Winners(int id, [FromQuery] string? key)
    {
        if (await DenyDraw(id, key) is { } no) return no;
        return Ok(await (from d in db.Draws
                         join p in db.Participants on d.ParticipantId equals p.Id
                         where d.EventId == id && d.Status != DrawStatus.Void
                         orderby d.At descending
                         select new WinnerRow(d.Id, p.DisplayId, p.Name, d.Status.ToString(), d.At)).ToListAsync());
    }

    /// The server picks the winner with a cryptographic RNG before any animation runs, and records it
    /// at once. There is deliberately no way to choose or influence the winner (PRD FR-27/28).
    [HttpPost("api/events/{id:int}/draws"), AllowAnonymous]
    public async Task<IActionResult> Spin(int id, [FromQuery] string? key)
    {
        if (await DenyDraw(id, key) is { } no) return no;

        for (var attempt = 0; attempt < 3; attempt++)
        {
            var pool = await Eligible(id).OrderBy(p => p.Id).Select(p => p.Id).ToListAsync();
            if (pool.Count == 0) return Conflict(new { error = "Everyone in this event has already been drawn." });

            var winnerId = pool[RandomNumberGenerator.GetInt32(pool.Count)];
            var draw = new Draw
            {
                EventId = id, ParticipantId = winnerId, OperatorId = key is null ? UserId : 0 /* 0 = public link */, PoolSize = pool.Count,
                PoolHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join(',', pool)))),
            };
            db.Draws.Add(draw);
            try
            {
                await db.SaveChangesAsync();
            }
            catch (DbUpdateException) // another spin took the same person a moment earlier: pick again
            {
                db.Entry(draw).State = EntityState.Detached;
                continue;
            }
            var p = await db.Participants.SingleAsync(x => x.Id == winnerId);
            return Ok(new WinnerDto(draw.Id, p.DisplayId, p.Name, pool.Count));
        }
        return StatusCode(503, new { error = "The draw is busy. Try again." });
    }

    /// Clear the winner list: everyone is back in the draw, and the name list can be replaced again.
    /// ponytail: deletes the draws, so test spins leave no trace; keep them as Void instead if an audit trail is ever required.
    [HttpDelete("api/events/{id:int}/draws")]
    public async Task<IActionResult> ClearWinners(int id)
    {
        if (!await MyEvents().AnyAsync(e => e.Id == id)) return NotFound();
        await db.Draws.Where(d => d.EventId == id).ExecuteDeleteAsync();
        return NoContent();
    }

    /// The winner wasn't there to collect. They stay out of the pool; the next spin draws someone else.
    [HttpPost("api/draws/{drawId:int}/absent")]
    public async Task<IActionResult> Absent(int drawId)
    {
        var draw = await db.Draws.SingleOrDefaultAsync(d => d.Id == drawId && MyEvents().Any(e => e.Id == d.EventId));
        if (draw is null) return NotFound();
        if (draw.Status == DrawStatus.Confirmed) { draw.Status = DrawStatus.Absent; await db.SaveChangesAsync(); }
        return NoContent();
    }

    IQueryable<EventDto> Project(IQueryable<Event> q) =>
        from e in q
        join d in db.Districts on e.DistrictId equals d.Id
        select new EventDto(e.Id, e.DistrictId, d.Code, e.Name,
            db.Participants.Count(p => p.EventId == e.Id),
            db.Participants.Count(p => p.EventId == e.Id
                && !db.Draws.Any(d => d.ParticipantId == p.Id && d.Status != DrawStatus.Void)));
}
