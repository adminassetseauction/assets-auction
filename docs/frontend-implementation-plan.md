# 360watts Auctions: Frontend Implementation Plan

Status: **phases 0 to 7 built; real Postgres backend deployed** (Oct 14, 2026; see section 13). Phase 8 browser tests still need updating. Items marked *(my call)* are my choices, not yours; change any of them.

## 1. What we are building

A property e-auction site run by one company (360watts).

- **Admin** (the company): verifies and registers bidders, posts and manages every property, confirms earnest money (EMD), sees an analytics overview.
- **Bidder** (verified customer): browses auctions, bids live, tracks bids and EMD payments (the watchlist was removed Oct 14).
- No client or property-owner login. No public self-registration; the "Get verified" page only collects an application.
- Look: light theme **Daylight** (stone white, forest green, Newsreader) and dark theme **The Hall** (midnight indigo, brass, Bodoni Moda). Body font Figtree in both. Login page uses the **Rising skyline** art.

The working HTML prototype in `prototype/` is the visual spec. The production frontend reproduces it screen for screen, then connects it to the real server.

## 2. Decisions

| Area | Choice *(my call)* | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Public pages can be search-friendly, route guards by role, largest ecosystem. |
| Styling | **Tailwind + CSS variables for tokens** | Tokens drive both themes; Tailwind keeps spacing on one scale. |
| Components | **shadcn/ui (Radix)**, restyled to our tokens | Accessible dialog, tabs, select, toast out of the box. |
| Server data | **TanStack Query** | Caching, retries, invalidation. |
| Live updates | **Native `EventSource`** into the query cache | Server already pushes bids over SSE; no WebSocket needed. |
| Forms | **React Hook Form + Zod** | Same rules in the browser and in tests. |
| Money, dates | Built-in `Intl` (`en-IN`) | Lakh/crore grouping with no library. |
| Charts | Small hand-written SVG component | Only one chart type; no chart library. |
| Tests | **Vitest** (logic), **Playwright** (flows, layout, a11y via axe) | Real-browser checks proved their worth in the prototype review. |
| Package manager | pnpm | Fast, strict. |

Skipped on purpose: Storybook (a `/dev/kitchen-sink` page covers it), global state library (query cache plus URL state is enough), i18n (English only), animation library (CSS only).

## 3. Roles, routes and guards

| Route | Who | Screen |
|---|---|---|
| `/login` | everyone | Login with skyline panel |
| `/get-verified` | everyone | Application form |
| `/` | bidder, admin | Auctions list: live, upcoming, closed |
| `/auctions/[id]` | bidder, admin | Lot detail and live bidding (admin sees it read-only) |
| `/my-bids` | bidder | Active, closed, EMD payments, verification (tabs by URL hash) |
| `/admin` | admin | Overview dashboard |
| `/admin/listings` | admin | Listings table |
| `/admin/listings/new`, `/admin/listings/[id]/edit` | admin | Property form |
| `/admin/verification` | admin | Applications |
| `/admin/people` | admin | Bidders: reset password, disable |
| `/admin/emd` | admin | Earnest-money payments |

Guard rule: server middleware reads the session role. Wrong role gets a clear "This page is for X" page with links, never a blank screen or a redirect loop. Logged-out visitors go to `/login` and return to the page they wanted.

## 4. Layout and alignment system (the consistency rules)

Everything below is enforced by shared components, not by remembering.

- **Spacing scale**: 4 px base. Allowed steps 4, 8, 12, 16, 24, 32, 48, 64. Tailwind config exposes only these; arbitrary values are a lint error.
- **Container**: one `Container` component, max width 1200, side gutter 16 px (mobile) and 32 px (≥768). Every page uses it; no page sets its own width.
- **Page anatomy** (same on every screen): sticky header 64 px → `PageHeader` (title, one-line description, optional action on the right) → optional `KpiRow` → content → footer. Vertical gap between blocks is 24 px.
- **Cards and panels**: one `Panel` component, padding 24 (16 on mobile), border 1 px `--line`, radius from the theme token (10 px light, 4 px dark).
- **Grids**: content uses CSS grid with the same gap (24 px between panels, 16 px between form fields). Two-column forms collapse to one below 640 px. The lot page is content + 400 px bid panel from 960 px up, stacked below.
- **Tables**: one `DataTable`; numbers right-aligned with tabular figures; header row 12 px label; row padding 12 × 16; horizontal scroll inside the table wrapper, never the page.
- **Alignment rules**: text left-aligned, money and counts right-aligned in tables, headings share one left edge with their content, icon buttons are 44 × 44 so rows line up.
- **Breakpoints**: 375, 768, 1024, 1440. Every page is checked at all four.
- **Type scale** (ratio 1.25): 12.8 / 14 / 16 / 20 / 25 / 31 / 39 / 49 px. Line length for prose at most 68 characters.
- **Colour**: only semantic tokens (`--paper --sheet --ink --muted --line --live --leaf --brick --warn`). No raw hex in components (lint-checked). Both themes must pass 4.5:1 for text and 3:1 for borders and focus rings.
- **Shape rule**: radius and button shape come from the theme (pill buttons in light, square in dark); components never set their own radius.

## 5. Component inventory

| Group | Components |
|---|---|
| Shell | `AppShell`, `Header` (nav by role, theme toggle, notifications, user), `Footer`, `Container`, `PageHeader`, `ThemeToggle` (system, light, dark; saved), `RoleGuard` |
| Display | `Panel`, `KpiRow`, `StatusBadge` (live, upcoming, closed, pending), `EmptyState`, `Skeleton`, `SkylineArt` |
| Auctions | `LotCard`, `LotList`, `FilterBar`, `Gallery`, `FactsGrid`, `DocumentList`, `AmenityChips`, `TermsList` |
| Bidding | `BidPanel`, `BidStepper`, `QuickJumps`, `ConfirmBidDialog`, `BidTimeline` (the rail: bids as ticks, dashed auto-extension), `BidHistory`, `LeaderLine`, `StickyBidBar` (mobile), `EmdGate` |
| Forms | `Field` (label, hint, inline error), `MoneyInput` (₹ format plus words), `DateTimeField`, `PasswordField`, `FileField`, `Switch` |
| Data | `DataTable`, `Tabs` (arrow keys, URL hash), `BarChart`, `ActivityFeed` |
| Feedback | `Toast`, `LiveRegion` (screen-reader announcements for meaningful changes only), `ConfirmDialog` |

Each component gets: typed props, keyboard behaviour, both themes, and an entry on `/dev/kitchen-sink`.

## 6. Data layer

- **API client**: one typed `api()` wrapper (JSON only, cookie session, maps errors to `{message, fieldErrors?, min?}`). Zod schemas for every response.
- **Query keys**: `['projects']`, `['project', id]`, `['me']`, `['admin','users']`, `['admin','stats']`, and so on. Mutations invalidate by key.
- **Live bidding**: `useAuctionStream(id)` opens `EventSource`, writes each event into the `['project', id]` cache, reconnects with back-off, and tracks `serverClockOffset = event.now - Date.now()`.
- **Clock**: one shared 1 s ticker hook; components subscribe to the minutes and seconds they show. Never re-render a whole page on a tick (this caused the focus-loss bug in the prototype).
- **Bidding is server-authoritative**: the page never shows a bid as accepted until the server says so. A rejected bid shows the server's minimum ("Outbid. Minimum is now ₹…") and moves the stepper.
- **Backend gaps the UI needs** (backend work, tracked separately): `GET /api/admin/stats` (live count, upcoming, month-by-month), EMD record and confirm endpoints, watchlist, bidder applications and approval, documents and image upload, auto-extension on late bids with a cap, optional hidden reserve price, listing fields beyond title and price (type, address, facts, amenities). Until these exist, the frontend runs against a mock layer (MSW) that matches the same schemas.

## 7. Phases

Each phase ends with its "done when" checks passing; nothing moves on with open high-severity bugs.

| # | Phase | Delivers | Done when |
|---|---|---|---|
| 0 | Project setup and tokens | Next.js app, Tailwind config with the scale and both themes, fonts via `next/font`, lint rules (no raw hex, no arbitrary spacing), CI script, `/dev/kitchen-sink` | App builds; theme toggle works; lint rules fail on a sample violation |
| 1 | Shell, auth, guards | `AppShell`, `Header`, `Footer`, `Container`, `PageHeader`, login page with skyline art, session handling, `RoleGuard`, `/get-verified` | Login as each role lands on the right page; wrong-role page shows; logout works |
| 2 | Auctions list and lot detail (read-only) | `LotCard`, `FilterBar`, tabs for live/upcoming/closed, `Gallery`, facts, documents, terms | Matches prototype at 4 widths × 2 themes; no horizontal scroll |
| 3 | Live bidding | `useAuctionStream`, `BidPanel`, stepper, confirm dialog, `BidTimeline`, history, `StickyBidBar`, `EmdGate`, announcements | Two browsers see each other's bids within a second; focus survives ticks; rival bid while the dialog is open disables Confirm; auto-extension visible |
| 4 | Bidder area | `/my-bids` tabs, watchlist, verification status | Counts match the data; tab arrow keys and URL hash work |
| 5 | Admin overview and listings | `KpiRow`, closing-soonest, needs-you, month-by-month `BarChart` and table, activity feed, listings table, property form with `MoneyInput` | Dashboard numbers equal the stats endpoint; form validates inline; end must be after start |
| 6 | Admin verification, people, EMD | Applications with checklists and approve/reject, credentials dialog (password shown once), reset/disable, EMD confirm | Approve disabled until all checks pass; reset/disable log the user out immediately |
| 7 | Hardening | Accessibility pass, empty/error/loading states everywhere, reduced motion, 404 and error pages, performance budget | axe: 0 serious issues; Lighthouse accessibility ≥ 95; first load JS under budget |
| 8 | Integration and release | Switch from mock layer to the real server, end-to-end suite, deploy to staging | All Playwright flows green against the real server |

Estimated size: about 8 to 10 working days for phases 0 to 7 by one developer; phase 8 depends on the backend gaps above.

## 8. Quality gates

Automated, run on every change:

1. **Layout check (Playwright)**: every page × 4 widths × 2 themes: no horizontal overflow, no element wider than the viewport, screenshots compared with the approved baseline.
2. **Alignment check**: a script asserts shared edges (page title left edge equals content left edge; table money columns right-aligned; panel paddings equal).
3. **Accessibility**: axe on every page; keyboard-only run through login → bid → logout; focus visible; dialogs trap and return focus; reduced-motion honoured.
4. **Contrast**: computed from the token values for both themes; fails the build below 4.5:1 (text) or 3:1 (borders, focus).
5. **Bid logic (Vitest)**: stepper minimums, multiples, Indian number formatting and words, countdown with server offset, extension display.
6. **Flows (Playwright)**: bid happy path, outbid, EMD gate states, auction closing mid-dialog, admin approve/reject, role guards, theme persistence.

Manual before each release: one pass on a real phone and Safari (not covered by the automated run).

## 9. Carry-over fixes from the prototype review

Rebuild must not reproduce these: register mobile pattern invalid (unescaped `-` in a character class); Enter in the EMD dialog cancels instead of submitting; menu button visible on desktop; focus lost to the page top after a confirmed bid or a removed trigger; stepper active while you are already leading; decimals allowed in the starting price; sticky "Bid" bar shown when bidding is not allowed; faint field borders (below 3:1) and low-contrast disabled buttons.

## 10. Out of scope (for now)

Client/seller logins, payments inside the app (EMD is by bank transfer and confirmed by the admin), proxy/auto-bidding, mobile apps, multiple languages, in-app chat, email/SMS notification templates, image editing.

## 11. Open decisions for you

1. **Stack**: confirm Next.js + TypeScript + Tailwind + shadcn/ui, or name your own.
2. **Backend**: keep the current Node + SQLite server and extend it with the endpoints in section 6, or move to a larger stack before launch?
3. **Photos and documents**: where are uploaded files stored (server disk, or cloud storage)?
4. **Hosting and domain**: where does the production site run?
5. **Notifications**: do bidders need email or SMS alerts (outbid, closing soon), or is in-page enough for launch?

## 12. Build status (Oct 13, 2026)

Built in `web/`, running against a dummy backend and JSON-file database inside the app (`src/server`, `src/app/api`). See `web/README.md` to run it.

Differences from the plan above, all on the lean side:
- **No shadcn/ui or Radix.** Native `<dialog>`, `<select>` and our own small tabs cover everything; fewer dependencies.
- **npm instead of pnpm** (already installed). Next.js 16 uses `proxy.ts` instead of `middleware.ts` for the route guard.
- **No `/dev/kitchen-sink` page.** The screens themselves are built only from the shared components, and the layout tests check them.
- **Extension cap built in** (30 minutes in total), and the dummy server simulates rival bidders so live auctions keep moving.

Checks passing: 10 unit tests (money formatting, bid rules, auto-extension); 14 browser flow tests (login and return-to page, role guards, theme persistence, live bidding seen by a second browser, stepper, focus kept during clock ticks, dialog focus return, EMD inline errors and confirmation, application approval, listing form validation, disabling a bidder, tab arrow keys); 30 layout and accessibility tests (15 pages x 2 themes, each at 375, 768, 1024 and 1440 px: no sideways scroll, shared left edge, no console errors, no serious axe issues); TypeScript and ESLint clean; production build succeeds.

Not covered yet: a real phone and Safari, a real screen reader, and screenshot-comparison baselines (the layout suite checks measurements, not pixels).

## 13. Update (Oct 14, 2026)

- **Real backend**: Postgres inside the Next.js app (`src/server`, `src/app/api`), replacing the JSON dummy and the simulated rivals. Deployed on Vercel with Neon Postgres, function region Singapore. 25 API tests and 10 unit tests pass.
- **Bidder privacy** (server-enforced): district and state only (field `City` is now `District`, new `State`); bid history by username only (button on the Current bid card; no names or ids); no other bidder's name or id; description, facts, amenities, documents and inspection notes admin only.
- **Changes to the screens above**: watchlist removed (nav link, My bids tab, hearts); My bids gains an EMD payments tab; the lot page hides the Overview section when empty.
- **Not done**: Playwright flows for bid history, watch and City need updating; screens for settlements, refunds and the audit log; forced password change; notifications.

## 14. Update (Oct 16-20, 2026)

- **Name and production**: site renamed Victory Realty (Oct 16). Demo data wiped from the Neon production database and `ALLOW_DEMO_RESET` removed (Oct 17); one admin remains. Approving a bidder e-mails the login (Gmail SMTP).
- **Media**: photos (Vercel Blob, direct upload) and one video, reorderable, at least one photo or a video (was 3 photos); documents removed. Map link optional and admin only. This answers open decision 3 above.
- **Drafts**: bidding details and bidders can be set after listing; drafts are hidden from bidders and publish with full checks. Private listings are hidden from everyone not invited.
- **EMD**: bidder submits amount and UTR; admin verifies in the EMD payments tab or records offline receipts; refunds are marked with a bank reference and shown to the bidder. Still no payment gateway.
- **Times**: opening and closing time stay editable after payments; after a bid only the closing time, while live. Price, step and visibility stay locked.
- **Mobile**: current bid and time left in the sticky bar, safe-area padding, outbid toast and vibration.
- **Not built**: admin bidding under an anonymous id (shill bidding, declined); EMD deadline, refund due dates, bank details for refunds; Playwright and API tests need updates for drafts, the photo minimum, the EMD amount and the admin-only map link. A production migration (version 9) needs a redeploy.
