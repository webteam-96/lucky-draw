using System.Net;
using System.Net.Http.Json;

namespace LuckyDraw.Api.Tests;

public class AuthTests(ApiFactory f) : IClassFixture<ApiFactory>
{
    record Me(int Id, string Name, string Email, string Role);

    [Fact]
    public async Task Login_wrong_password_returns_401_and_sets_no_cookie()
    {
        var r = await f.NewClient().PostAsJsonAsync("/api/auth/login", new { email = ApiFactory.SuperEmail, password = "nope" });
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        Assert.False(r.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Login_ok_sets_httponly_cookie_and_me_returns_role()
    {
        var c = f.NewClient();
        var r = await c.PostAsJsonAsync("/api/auth/login", new { email = ApiFactory.SuperEmail, password = ApiFactory.SuperPassword });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var cookie = Assert.Single(r.Headers.GetValues("Set-Cookie"));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);

        var me = await c.GetFromJsonAsync<Me>("/api/auth/me");
        Assert.Equal(ApiFactory.SuperEmail, me!.Email);
        Assert.Equal("SuperAdmin", me.Role);
    }

    [Fact]
    public async Task Me_anonymous_is_204_not_an_error()
    {
        var r = await f.NewClient().GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
    }

    [Fact]
    public async Task Five_failures_lock_account_even_for_correct_password()
    {
        const string pw = "Temp#Pass123";
        var email = await f.CreateUser(pw);
        var c = f.NewClient();
        for (var i = 0; i < 5; i++)
            await c.PostAsJsonAsync("/api/auth/login", new { email, password = "wrong" });

        var r = await c.PostAsJsonAsync("/api/auth/login", new { email, password = pw });
        Assert.Equal((HttpStatusCode)423, r.StatusCode);
    }

    [Fact]
    public async Task Logout_then_me_is_signed_out()
    {
        var c = await f.LoginAs(ApiFactory.SuperEmail, ApiFactory.SuperPassword);
        Assert.Equal(HttpStatusCode.NoContent, (await c.PostAsync("/api/auth/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await c.GetAsync("/api/auth/me")).StatusCode);
    }
}
