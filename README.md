# Rotary Lucky Draw

Two separate apps: `backend/` (.NET 10 API) and `frontend/` (React + Vite). See `PRD.md` for the product.

## Run locally

Needs the .NET 10 SDK, Node 22+, and SQL Server LocalDB.

```bash
# 1. API: set the first Super Admin once (stored in user-secrets, never in the repo)
cd backend/LuckyDraw.Api
dotnet user-secrets set "Seed:SuperAdmin:Email" "you@example.org"
dotnet user-secrets set "Seed:SuperAdmin:Password" "<10+ chars, upper, lower, digit, symbol>"
dotnet user-secrets set "Seed:Demo:Password" "<same rules>"   # optional: demo districts 3011/3170 + district3170@demo.local
dotnet run --launch-profile http                                # http://localhost:5080, creates the DB on first run

# 2. Frontend
cd frontend && npm install && npm run dev                       # http://localhost:5173
```

## Test

```bash
cd backend && dotnet test        # integration tests on a throwaway LocalDB database
cd frontend && npm run build && npm run lint
```

## Deploy (IIS)

- **API site:** install the .NET 10 Hosting Bundle, `dotnet publish -c Release`, and point the site at the output. Set `ConnectionStrings__Default`, `Cors__Origins__0` (the frontend URL) and the `Seed__SuperAdmin__*` values as environment variables on the app pool. The site needs an HTTPS binding.
- **Frontend site:** run `VITE_API_URL=https://<api-site> npm run build`, copy `frontend/dist`, and add a URL Rewrite rule that sends unknown paths to `/index.html`.
