using System.Net;
using System.Net.Http.Json;

namespace LuckyDraw.Api.Tests;

public class DistrictsTests(ApiFactory f) : IClassFixture<ApiFactory>
{
    record District(int Id, string Code, string Name);

    [Fact]
    public async Task SuperAdmin_sees_all_districts()
    {
        var c = await f.LoginAs(ApiFactory.SuperEmail, ApiFactory.SuperPassword);
        var list = await c.GetFromJsonAsync<List<District>>("/api/districts");
        Assert.Equal(["3011", "3170"], list!.Select(d => d.Code).Order());
    }

    [Fact]
    public async Task DistrictAdmin_sees_only_assigned_districts()
    {
        var c = await f.LoginAs(ApiFactory.DemoAdminEmail, ApiFactory.DemoPassword);
        var list = await c.GetFromJsonAsync<List<District>>("/api/districts");
        Assert.Equal("3170", Assert.Single(list!).Code);
    }

    [Fact]
    public async Task DistrictAdmin_with_no_districts_sees_empty_list()
    {
        const string pw = "Temp#Pass123";
        var c = await f.LoginAs(await f.CreateUser(pw), pw);
        Assert.Empty((await c.GetFromJsonAsync<List<District>>("/api/districts"))!);
    }

    [Fact]
    public async Task Anonymous_gets_401()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.NewClient().GetAsync("/api/districts")).StatusCode);
    }

    [Theory]
    [InlineData(ApiFactory.AllowedOrigin, true)]
    [InlineData("http://evil.test", false)]
    public async Task Cors_allows_only_configured_origin(string origin, bool allowed)
    {
        var req = new HttpRequestMessage(HttpMethod.Options, "/api/auth/login");
        req.Headers.Add("Origin", origin);
        req.Headers.Add("Access-Control-Request-Method", "POST");
        req.Headers.Add("Access-Control-Request-Headers", "content-type");
        var r = await f.NewClient().SendAsync(req);
        Assert.Equal(allowed, r.Headers.TryGetValues("Access-Control-Allow-Origin", out var v) && v.Single() == origin);
        if (allowed) Assert.Equal("true", r.Headers.GetValues("Access-Control-Allow-Credentials").Single());
    }
}
