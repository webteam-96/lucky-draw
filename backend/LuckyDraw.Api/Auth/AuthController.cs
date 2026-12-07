using System.ComponentModel.DataAnnotations;
using LuckyDraw.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace LuckyDraw.Api.Auth;

[ApiController]
[Route("api/auth")]
public class AuthController(SignInManager<AppUser> signIn, UserManager<AppUser> users) : ControllerBase
{
    public record LoginRequest([Required, EmailAddress, MaxLength(256)] string Email, [Required, MaxLength(128)] string Password);
    public record MeDto(int Id, string Name, string Email, string Role);

    private const string BadLogin = "Invalid email or password.";

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login(LoginRequest req)
    {
        var user = await users.FindByEmailAsync(req.Email);
        if (user is null || !user.Active) return Unauthorized(new { error = BadLogin });

        var result = await signIn.PasswordSignInAsync(user, req.Password, isPersistent: false, lockoutOnFailure: true);
        if (result.IsLockedOut)
            return StatusCode(StatusCodes.Status423Locked, new { error = "Too many failed attempts. This account is locked for 15 minutes." });
        if (!result.Succeeded) return Unauthorized(new { error = BadLogin });

        return Ok(await ToMe(user));
    }

    /// 200 with the user, or 204 when signed out. Being signed out is a normal answer here,
    /// not an error, so the browser console stays clean on every signed-out page load.
    [HttpGet("me")]
    [AllowAnonymous]
    public async Task<IActionResult> Me()
    {
        // ponytail: cookie stays valid until expiry after a user is deactivated; add SecurityStamp validation when user CRUD lands (M2).
        var user = User.Identity?.IsAuthenticated == true ? await users.GetUserAsync(User) : null;
        return user is null || !user.Active ? NoContent() : Ok(await ToMe(user));
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout()
    {
        await signIn.SignOutAsync();
        return NoContent();
    }

    private async Task<MeDto> ToMe(AppUser u) =>
        new(u.Id, u.Name, u.Email!, (await users.GetRolesAsync(u)).FirstOrDefault() ?? "");
}
