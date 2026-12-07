using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;

namespace LuckyDraw.Api.Tests;

/// The live-server setup: district, event and District Admin come from config (Seed:District, Seed:Event, Seed:DistrictAdmin).
public class LiveSeedFactory : ApiFactory
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureAppConfiguration(c => c.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Seed:Demo:Password"] = null,
            ["Seed:District:Code"] = "3170",
            ["Seed:District:Name"] = "Rotary District 3170",
            ["Seed:Event:Name"] = "Live Conference",
            ["Seed:DistrictAdmin:Email"] = "live@test.local",
            ["Seed:DistrictAdmin:Password"] = "Live#Pass123",
        }));
    }
}

public class LiveSeedTests(LiveSeedFactory f) : IClassFixture<LiveSeedFactory>
{
    [Fact]
    public async Task DistrictAdmin_from_config_sees_their_district_and_event()
    {
        var c = await f.LoginAs("live@test.local", "Live#Pass123");
        var districts = await c.GetFromJsonAsync<JsonElement[]>("/api/districts");
        var d = Assert.Single(districts!);
        Assert.Equal("3170", d.GetProperty("code").GetString());
        var events = await c.GetFromJsonAsync<JsonElement[]>($"/api/districts/{d.GetProperty("id").GetInt32()}/events");
        Assert.Equal("Live Conference", Assert.Single(events!).GetProperty("name").GetString());
    }
}
