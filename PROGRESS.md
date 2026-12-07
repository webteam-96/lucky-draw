# PROGRESS
**Goal:** Rotary Lucky Draw web app (see PRD.md)   **Done-condition:** PRD §12 acceptance criteria all pass
**Status:** 🟡 M1 of 8 done   **Last updated:** 2026-12-07

## Done
- [x] M1 Scaffold, auth, roles. Verified: `dotnet test` 11/11 ✅ (a mutation check shows the scoping tests catch a broken filter) · `npm run build` + lint ✅ · Chrome flow at 1440 + 390: logged-out redirect, bad-login error, Super Admin sees 3011 + 3170, District Admin sees only 3170, sign-out → /login ✅ · webcheck sweep 0 issues at 1440/768/390 ✅
  - Plan: docs/superpowers/plans/2026-12-07-m1-scaffold-auth-roles.md

## Next
- M2 Districts, events, prizes, users CRUD (Super Admin)
- M3 Upload + preview + clean-up (RID 3170 file → 1,408 entries)

## Known issues (non-blocking)
- A wrong-password attempt logs one "401" network line in the browser console. This is the correct HTTP answer.
- 423 lock-out is verified at the API level only. The UI shows the server's message, but this wasn't clicked through in the browser.
- A deactivated user's cookie stays valid until it expires (8 h). Fix with SecurityStamp validation in M2 (`ponytail:` note in AuthController).
