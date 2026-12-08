# PROGRESS
**Goal:** Rotary Lucky Draw web app (see PRD.md)   **Done-condition:** PRD §12 acceptance criteria all pass
**Status:** 🟡 M1 done + draw slice (core of M3/M4/M5) pulled forward at user request   **Last updated:** 2026-12-07

## Done
- [x] M1 Scaffold, auth, roles. Verified: `dotnet test` 11/11 ✅ (a mutation check shows the scoping tests catch a broken filter) · `npm run build` + lint ✅ · Chrome flow at 1440 + 390: logged-out redirect, bad-login error, Super Admin sees 3011 + 3170, District Admin sees only 3170, sign-out → /login ✅ · webcheck sweep 0 issues at 1440/768/390 ✅
  - Plan: docs/superpowers/plans/2026-12-07-m1-scaffold-auth-roles.md

- [x] Draw slice: events, Excel import with preview, server-side fair draw, reel draw screen. Verified: `dotnet test` 22/22 ✅ · real RID 3170 file → 1,437 rows, 1,408 names, 6 refunded + 23 duplicates skipped ✅ · 6 spins, no repeats, Mark absent works ✅ · reel 60 fps at 1920×1080 ✅ · all 1,404 remaining names and IDs fit in full at 1920/1366/390 ✅ · winner stays centred after resize ✅ · 0 console errors ✅

- [x] Draw screen redesign: Spotlight + Board styles. Verified at 1920/1366/390: 60 fps (Spotlight) / 59 fps (Board), no sideways scroll, 0 console errors, all 1,403 remaining names fit in full in both styles

- [x] Gift box style on the event banner. Verified at 1920 and 390: 60 fps, 0 console errors, no sideways scroll, all remaining names fit the brass plate at 1920/1366/390

- [x] Live: rid3170-dlts.rotaryindia.org on Plesk/IIS + MySQL. Verified 2026-12-08: API 204, District Admin sign-in/out in Chrome, event visible, 0 console errors, no sideways scroll at 1440/390

## Next
- Run the backend test suite against a local MySQL (needs a MySQL server on the dev PC)
- User picks a style (Gift box / Spotlight / Board) → delete the others
- Per-event backdrop upload (the UZVADD banner is hard-wired in the Gift box style)
- M2 Users + district assignment CRUD (Super Admin); deactivation with SecurityStamp
- Prizes (named, quantity), batch draws, Void (Super Admin), CSV import, exports, live link (SignalR)

## Known issues (non-blocking)
- The sound (reel ticks + fanfare) was not heard during testing; the headless check can't verify audio. Listen to it once before the event.
- A wrong-password attempt logs one "401" network line in the browser console. This is the correct HTTP answer.
- 423 lock-out is verified at the API level only. The UI shows the server's message, but this wasn't clicked through in the browser.
- A deactivated user's cookie stays valid until it expires (8 h). Fix with SecurityStamp validation in M2 (`ponytail:` note in AuthController).
