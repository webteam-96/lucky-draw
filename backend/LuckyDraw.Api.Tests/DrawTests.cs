using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace LuckyDraw.Api.Tests;

public class DrawTests(ApiFactory f) : IClassFixture<ApiFactory>
{
    record District(int Id, string Code, string Name);
    record EventDto(int Id, string Name, int Participants, int Remaining, string DrawKey);
    record Preview(int RowsRead, int Entries, List<Entry> Sample, List<Skip> Skipped, bool Saved);
    record Entry(string DisplayId, string Name);
    record Skip(int Row, string Name, string Reason);
    record Winner(int DrawId, string DisplayId, string Name, int PoolSize);
    record WinnerRow(int DrawId, string DisplayId, string Name, string Status);

    async Task<(HttpClient super, int eventId)> NewEvent(string district = "3170")
    {
        var c = await f.LoginAs(ApiFactory.SuperEmail, ApiFactory.SuperPassword);
        var d = (await c.GetFromJsonAsync<List<District>>("/api/districts"))!.Single(x => x.Code == district);
        var r = await c.PostAsJsonAsync("/api/events", new { districtId = d.Id, name = $"Ev {Guid.NewGuid():N}" });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return (c, (await r.Content.ReadFromJsonAsync<EventDto>())!.Id);
    }

    static async Task<HttpResponseMessage> Upload(HttpClient c, int eventId, Stream file, bool dryRun)
    {
        var form = new MultipartFormDataContent();
        var part = new StreamContent(file);
        part.Headers.ContentType = new MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        form.Add(part, "file", "people.xlsx");
        return await c.PostAsync($"/api/events/{eventId}/participants?dryRun={dryRun}", form);
    }

    [Fact]
    public async Task Dry_run_previews_without_saving_then_import_saves()
    {
        var (c, ev) = await NewEvent();
        var preview = await (await Upload(c, ev, Xlsx.People(3), dryRun: true)).Content.ReadFromJsonAsync<Preview>();
        Assert.Equal(3, preview!.Entries);
        Assert.False(preview.Saved);
        Assert.Equal(0, (await c.GetFromJsonAsync<EventDto>($"/api/events/{ev}"))!.Participants);

        var saved = await (await Upload(c, ev, Xlsx.People(3), dryRun: false)).Content.ReadFromJsonAsync<Preview>();
        Assert.True(saved!.Saved);
        Assert.Equal(3, (await c.GetFromJsonAsync<EventDto>($"/api/events/{ev}"))!.Participants);
    }

    [Fact]
    public async Task Everyone_can_win_and_nobody_wins_twice()
    {
        var (c, ev) = await NewEvent();
        await Upload(c, ev, Xlsx.People(12), dryRun: false);

        var winners = new List<string>();
        for (var i = 0; i < 12; i++)
        {
            var r = await c.PostAsync($"/api/events/{ev}/draws", null);
            Assert.Equal(HttpStatusCode.OK, r.StatusCode);
            var w = (await r.Content.ReadFromJsonAsync<Winner>())!;
            Assert.Equal(12 - i, w.PoolSize);
            winners.Add(w.DisplayId);
        }
        Assert.Equal(12, winners.Distinct().Count());                     // all 12 reachable, none repeated
        Assert.Empty((await c.GetFromJsonAsync<List<Entry>>($"/api/events/{ev}/pool"))!);

        var done = await c.PostAsync($"/api/events/{ev}/draws", null);
        Assert.Equal(HttpStatusCode.Conflict, done.StatusCode);
    }

    [Fact]
    public async Task Absent_winner_stays_out_of_the_pool_and_is_marked()
    {
        var (c, ev) = await NewEvent();
        await Upload(c, ev, Xlsx.People(2), dryRun: false);
        var w = (await (await c.PostAsync($"/api/events/{ev}/draws", null)).Content.ReadFromJsonAsync<Winner>())!;

        Assert.Equal(HttpStatusCode.NoContent, (await c.PostAsync($"/api/draws/{w.DrawId}/absent", null)).StatusCode);

        var pool = (await c.GetFromJsonAsync<List<Entry>>($"/api/events/{ev}/pool"))!;
        Assert.DoesNotContain(pool, p => p.DisplayId == w.DisplayId);
        var rows = (await c.GetFromJsonAsync<List<WinnerRow>>($"/api/events/{ev}/winners"))!;
        Assert.Equal("Absent", rows.Single().Status);
    }

    [Fact]
    public async Task Replacing_the_list_after_draws_started_is_refused()
    {
        var (c, ev) = await NewEvent();
        await Upload(c, ev, Xlsx.People(3), dryRun: false);
        await c.PostAsync($"/api/events/{ev}/draws", null);
        Assert.Equal(HttpStatusCode.Conflict, (await Upload(c, ev, Xlsx.People(3), dryRun: false)).StatusCode);
    }

    [Fact]
    public async Task District_admin_runs_own_district_but_cannot_see_others()
    {
        var (super, own) = await NewEvent("3170");
        var (_, other) = await NewEvent("3011");
        await Upload(super, own, Xlsx.People(2), dryRun: false);

        var da = await f.LoginAs(ApiFactory.DemoAdminEmail, ApiFactory.DemoPassword);
        Assert.Equal(HttpStatusCode.OK, (await da.PostAsync($"/api/events/{own}/draws", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await da.GetAsync($"/api/events/{other}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await da.PostAsync($"/api/events/{other}/draws", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await da.PostAsJsonAsync("/api/events", new { districtId = 1, name = "nope" })).StatusCode);
    }

    [Fact]
    public async Task Anonymous_cannot_draw()
    {
        var (_, ev) = await NewEvent();
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.NewClient().PostAsync($"/api/events/{ev}/draws", null)).StatusCode);
    }

    [Fact]
    public async Task The_draw_link_lets_anyone_draw_and_see_winners_but_not_mark_absent()
    {
        var (c, ev) = await NewEvent();
        await Upload(c, ev, Xlsx.People(3), dryRun: false);
        var key = (await c.GetFromJsonAsync<EventDto>($"/api/events/{ev}"))!.DrawKey;
        var guest = f.NewClient();

        Assert.Equal(3, (await guest.GetFromJsonAsync<EventDto>($"/api/events/{ev}?key={key}"))!.Remaining);
        Assert.Equal(3, (await guest.GetFromJsonAsync<List<Entry>>($"/api/events/{ev}/pool?key={key}"))!.Count);
        var w = await guest.PostAsync($"/api/events/{ev}/draws?key={key}", null);
        Assert.Equal(HttpStatusCode.OK, w.StatusCode);
        Assert.Equal(2, (await c.GetFromJsonAsync<EventDto>($"/api/events/{ev}"))!.Remaining);

        Assert.Equal(HttpStatusCode.NotFound, (await guest.PostAsync($"/api/events/{ev}/draws?key={(key[0] == '0' ? '1' : '0')}{key[1..]}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.PostAsync($"/api/events/{ev + 1}/draws?key={key}", null)).StatusCode);
        Assert.Single((await guest.GetFromJsonAsync<List<WinnerRow>>($"/api/events/{ev}/winners?key={key}"))!);
        var drawId = (await w.Content.ReadFromJsonAsync<Winner>())!.DrawId;
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.PostAsync($"/api/draws/{drawId}/absent?key={key}", null)).StatusCode);
    }

    [Fact]
    public async Task Clearing_winners_puts_everyone_back_and_unlocks_the_list()
    {
        var (c, ev) = await NewEvent();
        await Upload(c, ev, Xlsx.People(3), dryRun: false);
        await c.PostAsync($"/api/events/{ev}/draws", null);
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.NewClient().DeleteAsync($"/api/events/{ev}/draws")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await c.DeleteAsync($"/api/events/{ev}/draws")).StatusCode);
        Assert.Empty((await c.GetFromJsonAsync<List<WinnerRow>>($"/api/events/{ev}/winners"))!);
        Assert.Equal(3, (await c.GetFromJsonAsync<EventDto>($"/api/events/{ev}"))!.Remaining);
        Assert.Equal(HttpStatusCode.OK, (await Upload(c, ev, Xlsx.People(2), dryRun: false)).StatusCode);
    }
}
