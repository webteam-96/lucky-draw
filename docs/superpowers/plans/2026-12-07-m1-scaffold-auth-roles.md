# M1 — Scaffold, Auth & Roles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Super Admin and a District Admin can log in to a separate React frontend backed by a separate .NET 10 API. Each user sees only the districts their role allows.

**Architecture:** There are two independent projects. `backend/` is an ASP.NET Core 10 Web API (Controllers → EF Core → SQL Server) using ASP.NET Core Identity with an httpOnly cookie. `frontend/` is a Vite + React + TypeScript SPA that calls the API with `credentials: "include"`. In dev, Vite proxies `/api` to the API. In production they are two IIS sites (e.g. `luckydraw.<domain>` and `api.luckydraw.<domain>`), with CORS limited to the frontend origin.

**Tech Stack:** .NET 10, EF Core 10 (SqlServer), ASP.NET Core Identity, xUnit + `Microsoft.AspNetCore.Mvc.Testing`, SQL Server LocalDB (dev/test) · React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, React Router.

---

## Contract — M1 (done when all of these are true)
- [ ] `dotnet build` and `dotnet test` pass. `npm run build` passes in `frontend/`.
- [ ] `POST /api/auth/login` with a wrong password → 401, and no cookie is set.
- [ ] 5 wrong passwords → the account is locked (423), even with the correct password, for 15 minutes.
- [ ] Correct login → 200, an httpOnly cookie is set, and `GET /api/auth/me` returns the name, email and role.
- [ ] `GET /api/districts`: Super Admin sees **all** districts; District Admin sees **only their assigned** districts; anonymous → 401.
- [ ] `POST /api/auth/logout` → after it, `/api/auth/me` returns 401.
- [ ] UI: the login page shows an inline error on a bad login; a good login goes to the dashboard, which lists the user's districts; logout returns to login; visiting `/` while logged out redirects to `/login`.
- [ ] No console errors and no horizontal scroll at 1440 / 768 / 390 (playwright-cli check).
- [ ] No secrets in the repo: the seed passwords come from user-secrets or environment variables.

## File map
```
backend/LuckyDraw.slnx
backend/LuckyDraw.Api/
  Program.cs                      wiring: db, identity, cookie, cors, controllers, seed
  Data/AppDbContext.cs            IdentityDbContext + District + UserDistrict
  Data/Entities.cs                AppUser, District, UserDistrict, Roles constants
  Data/Seeder.cs                  migrate + roles + super admin (+ dev demo data)
  Data/Migrations/*               EF migrations
  Auth/AuthController.cs          login / logout / me
  Districts/DistrictsController.cs  GET scoped list
  appsettings.json                connection string, cors origins (no secrets)
backend/LuckyDraw.Api.Tests/
  ApiFactory.cs                   WebApplicationFactory on a throwaway LocalDB database
  AuthTests.cs
  DistrictsTests.cs
frontend/
  src/api.ts                      fetch wrapper + types
  src/auth.tsx                    useMe hook, RequireAuth guard
  src/pages/Login.tsx
  src/pages/Dashboard.tsx
  src/main.tsx, src/index.css
  vite.config.ts                  tailwind + /api proxy
```

## Tasks

### Task 1: Baseline
- [ ] `git init`, `.gitignore` (bin, obj, node_modules, dist, .vs, *.user, .webcheck), commit the PRD + plan: `chore: baseline`.

### Task 2: Backend scaffold + test harness
- [ ] `dotnet new webapi --use-controllers -n LuckyDraw.Api -o backend/LuckyDraw.Api -f net10.0`; `dotnet new xunit -n LuckyDraw.Api.Tests -o backend/LuckyDraw.Api.Tests -f net10.0`; create the solution and add both projects; add the project reference.
- [ ] Packages: `Microsoft.AspNetCore.Identity.EntityFrameworkCore`, `Microsoft.EntityFrameworkCore.SqlServer`, `Microsoft.EntityFrameworkCore.Design` (api); `Microsoft.AspNetCore.Mvc.Testing` (tests). Local tool `dotnet-ef`.
- [ ] Delete the WeatherForecast sample. `public partial class Program {}` so tests can host it.
- [ ] `dotnet build` → succeeds.

### Task 3: Data model + Identity + seed (test first)
- [ ] Write `AuthTests.Login_wrong_password_returns_401` and `Login_ok_then_me_returns_role` against `ApiFactory`. The factory points the connection string at `(localdb)\MSSQLLocalDB` with database `LuckyDraw_Test_<guid>`, sets `Seed:SuperAdmin:*` and `Seed:Demo=true`, and drops the database on dispose.
- [ ] Run → FAIL (no endpoints).
- [ ] Implement entities, `AppDbContext`, Identity (`AddIdentityCore<AppUser>().AddRoles<IdentityRole<int>>().AddEntityFrameworkStores<AppDbContext>().AddSignInManager()`), cookie (`HttpOnly`, `SameSite=Lax`, `Secure` always, 8 h sliding, 401/403 instead of redirects), lockout 5 attempts / 15 min, `AuthController`, `Seeder`, initial migration.
- [ ] Run → PASS. Commit `feat(api): identity login/logout/me`.

### Task 4: Lockout + logout (test first)
- [ ] Tests: `Five_failures_lock_account_returns_423`, `Logout_then_me_is_401`. Run → whichever fails, fix → PASS. Commit.

### Task 5: Scoped districts (test first)
- [ ] Tests: `SuperAdmin_sees_all_districts`, `DistrictAdmin_sees_only_assigned`, `Anonymous_gets_401`. Demo seed: districts 3011 and 3170; district admin assigned to 3170 only.
- [ ] Implement `DistrictsController` → PASS. Commit `feat(api): role-scoped districts`.

### Task 6: CORS for the separate frontend
- [ ] `Cors:Origins` from config; policy `AllowCredentials` + those origins only. Test `Cors_allows_configured_origin_only`. Commit.

### Task 7: Frontend scaffold
- [ ] `npm create vite@latest frontend -- --template react-ts`; add `tailwindcss @tailwindcss/vite @tanstack/react-query react-router`. Vite proxy `/api` → `http://localhost:5080`. `VITE_API_URL` (default `''`) for production.
- [ ] `npm run build` → passes. Commit `chore(web): scaffold`.

### Task 8: Login + guard + dashboard
- [ ] `api.ts` (`request<T>` with credentials, throws `ApiError{status}`), `auth.tsx` (`useMe`, `RequireAuth`), `Login.tsx` (email, password, inline error, a separate message for a locked account, disabled button while submitting), `Dashboard.tsx` (header with name, role, logout; district cards; loading / empty / error states).
- [ ] Design: stage navy `#0B1530`, Rotary gold `#F7A81B`, royal blue `#17458F`, warm white `#F6F1E7`; Fraunces (display) + Manrope (UI).
- [ ] `npm run build` passes. Commit `feat(web): login, guard, dashboard`.

### Task 9: Verify live (evaluator pass)
- [ ] Run the API on :5080 and Vite on :5173. Use playwright-cli: bad login → error visible; good login (super admin) → 2 districts; district admin → 1 district; logout → /login; `/` logged out → /login. Run `webcheck.js` at 1440/768/390, read the screenshots, 0 console errors.
- [ ] Update `PROGRESS.md`, `DECISIONS.md`. Commit.
