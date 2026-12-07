# PRD — Rotary Lucky Draw (v1)

**Owner:** Kalpesh · **Date:** 2026-12-07 · **Status:** Draft v2 (decisions from 2026-12-07 applied)

### Decisions locked (2026-12-07)
| Topic | Decision |
|---|---|
| Hosting | **IIS on Windows Server, ASP.NET Core (.NET 8)** |
| Shown on draw screen | **ID and Name only** |
| Win twice | **Never.** Once confirmed, a winner never appears in that event's pool again. No toggle. |
| ID | **Auto number** in file order on upload (`0001`, `0002`, …) |
| Spouses | **Not separate entries.** One entry per registration row. |
| Refunded / duplicates | **Excluded automatically**, and listed in the upload preview so the admin can check them |
| First real event | RID 3170 — 68th District Conference 2026-27 (UZVADD): 1,437 rows → **1,408 draw entries** |

---

## 1. Summary

A web application for running live lucky draws at Rotary district events. A **District Admin** uploads the list of participants and runs the draw on a projector screen. A **Super Admin** has full control over districts, events, users, prizes and results. It replaces the current two-page system at `luckydraw.rotarydistrict3011.org` with a secure, fair and visually impressive product.

**Success looks like:** a district admin with no training can upload a list, open the draw screen on a projector, press one button, and reveal a winner with a show-quality animation, in under 5 minutes from login.

---

## 2. What exists today (and why it must be replaced)

I read both live pages and their source on 2026-12-07.

| Page | What it does |
|---|---|
| `lucky-draw-data-upload.php` | One file input + "Upload" button. "First row will be skipped". Sample CSV columns: `name, designation, zone, district, club, spouse`. |
| `/` (draw screen) | Full-screen background image, an orange box that says "Who's Lucky??". "Who's Lucky" button flips through names every 200 ms with music, then stops on one. A "- All Designations -" dropdown (it actually filters by district). "Delete" and "Reset" buttons. jQuery 2 + Bootstrap 4. |

**Problems found in the current code:**

1. **The upload page has no login.** Anyone with the URL can replace the participant list.
2. **Only the first 4 people can ever win.** The picker uses `Math.floor(Math.random() * 4)`, so it only ever chooses from the first four entries, however many are uploaded.
3. **The winner can be pre-set.** The script has a `winnerId` hook that forces the box to land on a chosen person. Even if it's unused, this undermines trust in the draw.
4. **The winner is picked in the browser** with `Math.random()`, so there's no record, no audit trail and no proof of fairness.
5. **No history.** Delete and Reset destroy data. There's no list of who won which prize.
6. **Dated, fixed-size design.** It uses a 400×200 box with inline styles, doesn't scale to a projector or a phone, and has no branding control.

---

## 3. Users & roles

| Role | Can do | Cannot do |
|---|---|---|
| **Super Admin** | Everything: manage districts, events, users and prizes; upload data for any event; run any draw; void or redraw a winner; view audit logs; export results; set branding (logo, background, colours, music). | — |
| **District Admin** | Log in, see **only their assigned events**, upload or replace participant files, preview and validate data, run the draw (spin), mark a winner as absent and redraw, export the winner list. | Create users or districts, touch other districts' data, delete audit history, pre-select a winner. |
| **Audience (viewer)** | Watch the draw screen (projector or a shared read-only "live" link). | Any action. |

---

## 4. Scope

### In scope (v1)
- Login with roles (Super Admin, District Admin)
- Districts → Events → Prizes → Participants → Draws → Winners
- CSV / XLSX upload with validation and preview
- A projector-ready draw screen with premium animation
- Fair, server-side, auditable winner selection
- Winner history, export (CSV/XLSX/PDF) and audit log
- Per-event branding (logo, background, accent colour, music)

### Out of scope (v1)
- Public self-registration or ticket sales
- Payments
- SMS / WhatsApp / email notification of winners (→ backlog)
- Native mobile apps
- Multiple languages (→ backlog; English only in v1)

---

## 5. Functional requirements

### 5.1 Authentication
- FR-1 Email + password login. Passwords hashed (bcrypt/Argon2). Lockout after 5 failed attempts for 15 minutes.
- FR-2 The Super Admin creates District Admin accounts and assigns them to one or more districts.
- FR-3 "Forgot password" via email reset link. Sessions expire after 8 hours.

### 5.2 Super Admin — management
- FR-4 CRUD for **Districts** (e.g. 3011), with name, code and logo.
- FR-5 CRUD for **Events** (e.g. "District Installation 2026"), with district, date, venue, status (Draft / Live / Closed) and branding.
- FR-6 CRUD for **Prizes** per event: name, quantity, sort order, optional image. Example: "Gold coin × 1", "Gift hamper × 10".
- FR-7 CRUD for **Users**, with role and district assignment, plus activate/deactivate.
- FR-8 Dashboard: events by status, participant counts, draws done vs remaining, recent activity.

### 5.3 Participant upload (both roles)
- FR-9 Accepts `.xlsx` and `.csv`, max 10 MB / 20,000 rows. The first sheet is read.
- FR-10 **Two accepted layouts:**
  - **Registration report** (the real file, e.g. *"RID 3170 - 68th District Conference … Registration Report.xlsx"*). The columns used are `Name` (required) and `Mobile` (only for the duplicate check). Every other column is ignored.
  - **Simple template** (download from the app): `name*`, `id` (optional). If `id` is filled in, it is used instead of the auto number.
- FR-11 The header row is found by column name, case-insensitively, in any column order. Fully empty rows are skipped.
- FR-12 **Automatic clean-up, in this order:**
  1. Skip any row where **any cell** says `REFUNDED`. In the real file this marker sits in an **unnamed column**, so the check must not rely on a header.
  2. Trim the name and collapse repeated spaces.
  3. Remove duplicates where **name + mobile** are the same (repeat or upgrade registrations). The first occurrence is kept.
  4. Same name but a different mobile = **different people**, so both are kept.
  5. Give the remaining rows **auto IDs** in file order, zero-padded to the size of the list (`0001`–`1408`).
- FR-13 **Preview before saving:** total rows read, entries to import, and two expandable lists, "Skipped: refunded (6)" and "Skipped: duplicate (23)", plus a sample of the first 50 entries showing **ID + Name**. The admin then chooses **Import** or **Cancel**.
- FR-13a **Minimal data stored:** only ID, Name and a **hash** of the mobile number (for duplicate checks on later uploads). Email, phone, payment and spouse details are **never stored**.
- FR-13b Verified against the real file (2026-12-07): 1,437 rows → 6 refunded skipped → 23 duplicates removed → **1,408 entries**.
- FR-14 Uploads are blocked once an event is **Closed**. Replacing the list after draws have started requires confirmation and is written to the audit log. **Winners stay excluded**: re-uploading never puts a past winner (matched by name + mobile hash) back into the pool.
- FR-15 Participants can be searched by ID or name in a table, with a remove-one-person action (logged).

### 5.4 Draw screen (the showpiece)
- FR-16 Opens full-screen at `/draw/:eventId`, designed for **1920×1080 projectors** and scaling down to laptops and tablets.
- FR-17 Shows the event logo, event name, **current prize** (name + image + "3 of 10 remaining"), and the main reveal stage.
- FR-18 *(Removed in v2: the file has only ID + Name, so there is nothing to filter by.)*
- FR-19 **Spin** button. **Spacebar** also spins, and a clicker/remote works because it sends a keypress. The button is disabled while spinning.
- FR-20 The spin plays the animation (§7) and reveals **only the winner's ID and Name** in large type (e.g. `#0427 · Name`), followed by a celebration. The reel also shows only ID + Name. No other personal data ever appears on screen.
- FR-21 After the reveal, the admin chooses **Confirm winner** (default), **Absent → redraw** (the person stays recorded as "absent", then the next spin runs), or **Void** (Super Admin only, with a reason).
- FR-22 A confirmed winner is **permanently removed from the pool** for this event, enforced in the database by a unique constraint on (event, participant) for confirmed winners. There is **no setting to allow winning twice**. An "absent" person is also removed from the pool. A Super Admin "void" (a mistake) is the only action that puts a name back, and it is written to the audit log.
- FR-23 **Batch mode:** draw N winners at once for bulk prizes ("10 hampers"). Names reveal one after another, then appear in a grid.
- FR-24 Side panel or toggle: **winners so far** for this event.
- FR-25 Sound: background music while spinning, a tick per name, a fanfare on reveal. A mute toggle is always visible.
- FR-26 **Read-only live link** (`/live/:eventId`) that mirrors the draw screen in real time for remote viewers or a second screen.

### 5.5 Fairness & integrity (non-negotiable)
- FR-27 **The server picks the winner** with a cryptographically secure RNG (`crypto.randomInt` / `RandomNumberGenerator`) from the eligible pool, **before** the animation starts. The browser only animates towards the result it was given.
- FR-28 **No code path exists to pre-select or force a winner.** This is an explicit acceptance criterion and must be checked in code review.
- FR-29 Each draw stores: timestamp, operator, filters used, pool size, pool snapshot hash (SHA-256 of the eligible participant IDs), winner, and outcome (confirmed / absent / void).
- FR-30 The audit log is append-only. Admins cannot delete it.
- FR-31 Results export (PDF/XLSX) includes the audit fields so the organisers can publish proof of the draw.

### 5.6 Results & reports
- FR-32 Winners list per event: prize, winner details, time, operator, status.
- FR-33 Export to CSV, XLSX and a printable PDF certificate list.
- FR-34 **Reset event** (Super Admin only) archives the existing results. It does not delete them.

---

## 6. Data model (draft)

```
District(id, code, name, logo)
User(id, name, email, password_hash, role[SUPER_ADMIN|DISTRICT_ADMIN], active)
UserDistrict(user_id, district_id)
Event(id, district_id, name, date, venue, status, branding_json)
Prize(id, event_id, name, quantity, image, sort_order)
Participant(id, event_id, display_id, name, mobile_hash, upload_batch_id, active)   -- display_id = "0427"; nothing else personal stored
UploadBatch(id, event_id, file_name, rows_ok, rows_failed, mode[REPLACE|APPEND], uploaded_by, at)
Draw(id, event_id, prize_id, operator_id, filters_json, pool_size, pool_hash, winner_participant_id, status[CONFIRMED|ABSENT|VOID], void_reason, at)
AuditLog(id, actor_id, action, entity, entity_id, details_json, at)
```

---

## 7. Design & animation direction

**Mood:** a gala-night stage. It should feel like an award show, not an admin form. Deep navy stage, Rotary gold (`#F7A81B`) as the hero accent, Rotary royal blue (`#17458F`), warm white type. The exact palette and fonts are locked during design (tastemaker → `.tastemaker/style-lock.md`). Rotary logo usage must follow Rotary International brand guidelines.

**Draw animation, primary concept: "The Reel".**
1. Idle: a large glass panel glows softly with "Who's Lucky?" and slowly drifting gold particles.
2. Spin: names scroll vertically like a slot-machine reel, fast at first with motion blur. A subtle tick sound plays per name.
3. Slowdown: the reel decelerates over about 5–7 s with an easing curve. The last few names crawl past to build suspense.
4. Lock: the reel lands on the winner. The panel flashes gold, the camera "pushes in" (scale), and spotlight beams sweep.
5. Celebrate: confetti burst, fanfare, and the winner card animates in with **ID + Name** and the prize.

**Alternative concepts** to prototype and pick from, one per event via branding settings:
- **Card shuffle:** participant cards fan out, shuffle in 3D, then one flips over.
- **Name cloud:** every name floats in a 3D sphere that spins, then one name flies forward to the centre.
- **Wheel:** a classic spinning wheel, for small pools only (≤ 40 names).

**Motion rules:** 60 fps on a mid-range laptop with 20,000 names. Only render the visible slice of the reel, never 20k DOM nodes. Respect `prefers-reduced-motion` with a quick fade reveal. The total spin length is configurable (3–12 s).

**Admin panel:** a clean, quiet and fast dashboard in the same palette. Every table has loading, empty, error and success states.

---

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Draw screen at 60 fps; 20k-row upload parsed and previewed in < 5 s; winner API < 300 ms |
| Reliability | After a browser refresh mid-event, the screen resumes with the prize and winners intact (state on server) |
| Venue network | Draw screen assets cached after first load; a short network drop must not lose a confirmed winner (retry + clear error) |
| Security | HTTPS, role checks on every API, CSRF protection, file type checks, rate-limited login, no secrets in repo |
| Accessibility | WCAG 2.2 AA on the admin panel; keyboard-operable draw screen; reduced motion supported |
| Responsive | Admin: 390 / 768 / 1440 px. Draw screen: 1920×1080 primary, works on 1366×768 and tablets |
| Browsers | Latest Chrome, Edge, Safari, Firefox |
| Privacy | Phone numbers never shown on the draw screen; data can be deleted per event after it closes |

---

## 9. Stack (decided: IIS + .NET, frontend and backend separate)

- **Backend (`backend/`):** ASP.NET Core **.NET 10 (LTS, supported to Nov 2028)**. .NET 8 left support on 10 Nov 2026, so it isn't used. Controllers → EF Core 10 → **SQL Server**, ASP.NET Core Identity with an httpOnly cookie. **ClosedXML** reads `.xlsx` and **CsvHelper** reads `.csv` (M3).
- **Frontend (`frontend/`):** React 19 + TypeScript + Vite, Tailwind v4, TanStack Query, React Router. GSAP, canvas-confetti and Howler.js arrive with the draw screen (M5).
- **Deployment:** **two IIS sites**, e.g. `luckydraw.<domain>` (static `dist/` + URL Rewrite fallback to `index.html`) and `api.luckydraw.<domain>` (the .NET API, **.NET 10 Hosting Bundle**, in-process). Both share a registrable domain, so the `SameSite=Lax` auth cookie works. The API's CORS allows only the frontend origin (`Cors:Origins`). The frontend is built with `VITE_API_URL=https://api.luckydraw.<domain>`.
- **Realtime (live link, M7):** SignalR, which needs the **IIS WebSocket Protocol** feature.
- The upload limit is raised in the API's `web.config` (`maxAllowedContentLength` = 10 MB) in M3.

---

## 10. Milestones

| # | Slice | Demo / done when |
|---|---|---|
| 1 | Scaffold, auth, roles | Super Admin logs in; District Admin sees only their districts |
| 2 | Districts, events, prizes, users CRUD | Super Admin sets up "District 3011 Installation" with 3 prizes |
| 3 | Upload + preview + clean-up | The RID 3170 registration report imports as **1,408 entries** (6 refunded + 23 duplicates skipped and listed); a 20k-row XLSX imports in < 5 s |
| 4 | Server-side draw API + audit | 1,000 test draws show every participant can win (fixes the "only 4" bug); audit rows written |
| 5 | Draw screen: "The Reel" animation | Spin → reveal → confirm/absent works on a 1080p projector at 60 fps |
| 6 | Batch mode, filters, winners panel | 10 winners drawn for one prize in one action |
| 7 | Live link (SignalR) + exports | A second screen mirrors the draw; PDF/XLSX export includes audit data |
| 8 | Polish, a11y, QA, deploy | Full checklist passes; production URL live |

---

## 11. Open questions (my default in brackets)

1. **District Admin scope:** one district each, or can one admin run several districts? *[one or more, assigned by Super Admin]*
2. **Prizes:** do you need named prizes, or just "draw a winner"? *[named prizes with quantities, optional]*
3. ~~Win twice~~: decided, never.
4. ~~Hosting~~: decided, IIS + .NET 8.
5. **Branding:** do we have official Rotary/district logos and permission to use them? *[Super Admin uploads them per event]*
6. **Music:** reuse the old track, or license new audio? *[royalty-free track, replaceable per event]*

---

## 12. Acceptance criteria (v1 release)

- [ ] The upload page is unreachable without login
- [ ] Every participant in a 20k pool can be selected (verified statistically over many draws)
- [ ] No API, UI or config option exists to choose the winner in advance
- [ ] Every draw has a matching audit row with its pool hash
- [ ] A confirmed winner never appears again in the same event, including after a page refresh or a re-upload (enforced by a DB constraint)
- [ ] The draw screen shows only ID + Name; no mobile, email, club or payment data reaches the browser
- [ ] The RID 3170 file imports as exactly 1,408 entries
- [ ] Refreshing the draw screen mid-event loses no data
- [ ] The draw animation holds 60 fps at 1920×1080 with 20k names
- [ ] Admin panel has no horizontal scroll and no console errors at 390 / 768 / 1440
