# Victory Realty: frontend

Next.js (App Router) + TypeScript + Tailwind, with the backend inside the app (`src/server`, `src/app/api`) on **Postgres**.

## Run

```
npm install
DATABASE_URL=postgres://user:pass@host/db npm run dev          # http://localhost:3000
```

Environment (tables are created automatically on first request):

- `DATABASE_URL`: Postgres connection string (required). `DB_POOL`: max connections (default 10; use a small number on serverless).
- `ADMIN_PASSWORD` (and optional `ADMIN_USERNAME`, default `admin`): creates the first admin on an empty database.
- `BLOB_READ_WRITE_TOKEN`: Vercel Blob store (`victory-realty-photos`) for listing photos and the video; added by linking the store to the project.
- `SMTP_USER`, `SMTP_PASS` (optional `SMTP_FROM`, `SITE_URL`): Gmail SMTP app password; approving a bidder e-mails the login. Unset, nothing is sent and the login still shows in the admin dialog.
- `ALLOW_DEMO_RESET`: seeds demo data on an empty database and enables the footer's "Reset demo data" / `POST /api/dev/reset`, which **wipes the database**. `1` lets anyone reset (local runs, browser tests); `admin` only a signed-in admin (the hosted demo). Leave it unset once real data exists. Demo logins (password `demo1234`): `admin`, `bidder1024`, `bidder1031`.

### Run locally with no hosted database and no login

Put this in `.env.development.local` (git-ignored; `.env.local` from `vercel env pull` has the secret values blank):

```
DATABASE_URL=postgres://postgres@127.0.0.1:54329/postgres
DEV_AS=admin                 # signs every request in as this user; try bidder1024. Never honoured in production
ALLOW_DEMO_RESET=1
DB_POOL=1
```

Then, in two terminals: `npm run db` (an embedded Postgres, PGlite, data in `~/.auction-pglite`) and `npm run dev`.

- Run only one dev server: the embedded database takes one app connection at a time.
- Start `npm run db` first. To stop, stop `npm run dev` first and the database second. If you see `ECONNRESET`, stop both, delete `~/.auction-pglite` and start again (it only holds the reseeded demo data).
- Remove the `DEV_AS` line to get the login screen back.

## Check

```
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm test             # unit tests: money formatting, bid rules, auto-extension
BASE_URL=http://localhost:3000 node --test tests/api.test.mjs   # 25 API tests; needs a running app on a SCRATCH database with ALLOW_DEMO_RESET=1 (about 40 seconds)
npm run e2e          # browser tests: builds the app first, then runs flows, layout at 4 widths x 2 themes, typography, accessibility
npx playwright test flows        # one suite (also builds first). Stop `npm run dev` before running browser tests: both use the .next folder
```

## Where things are

- `src/app/(public)`: login, get verified. `src/app/(app)`: signed-in pages (bidder and admin). `src/proxy.ts`: role guard.
- `src/components/ui.tsx`: the shared layout pieces (Container, PageHeader, Panel, KpiRow, buttons, badges). Pages are built only from these, which keeps alignment and spacing identical everywhere.
- `src/app/globals.css`: the colour tokens for both themes. Components use token classes (`bg-paper`, `text-muted`), never raw colours.
- `src/lib`: API client, shared bid rules, formatting, validation schemas, live-data hooks.
- `src/server` + `src/app/api`: the backend (Postgres). The UI only talks to `/api/...` through `src/lib/api.ts`.

## Backend rules worth knowing

- Passwords are scrypt-hashed; sessions are rows in `sessions` (7 days).
- A bid takes a row lock on its lot, so simultaneous bids are judged one at a time against the true highest bid. `bids` has `unique (lot_id, amount)` as a second guard.
- Bids use the database clock. A bid above 10 times the current price is refused as a typing slip.
- After a close, `/api/admin/settlements` shows the winner, the 25% deposit (EMD included, due in 48 hours) and the balance (15 days); admins mark each step or a default (EMD forfeited). Losing bidders' EMD shows as `refund: "due"` until marked refunded.
- Every admin action is written to `audit` (`GET /api/admin/audit`). Five wrong passwords lock a username for 15 minutes; the public form is limited to 5 per hour per address. Only a hash of each session token is stored.
- Once a listing has a bid or a payment, its price, step and visibility are locked. Opening and closing time and auto-extend stay editable: before a bid freely, after a bid only the closing time and only while live.
- A listing without price and times is saved as a **draft**: hidden from bidders, skipped by settlement, published later with the full checks (it cannot go back to a draft, except a closed listing with no bids). "Show on landing page" lists a draft publicly as **Yet to be scheduled**, with no price, dates or bidding. Private listings are visible only to invited bidders on every path.
- Media: at least one photo or a video, up to 10 photos and one video (50 MB), in the admin's order; the first photo is the cover. The map link is admin only.
- EMD: the bidder transfers by NEFT/RTGS and submits amount and UTR; the admin marks it received (EMD payments tab on Admin > Bidders), or records money received offline from the listing form. After a close, refunds are marked with the bank reference (`refund_ref`, `refunded_at`).
- Bids and payments are the record: a listing that has either cannot be deleted, and bidders are deactivated rather than deleted.
- The live stream polls the database every 3 seconds per open page (no shared memory is needed, so it works on serverless). Push via Postgres `LISTEN/NOTIFY` is the upgrade if load demands it.
- Bidders get a reduced view, enforced on the server: only district and state (no address or locality), no other bidder's name or id (the bid history, opened from the Current bid card, shows usernames only), and no description, facts, amenities, documents or inspection notes. Admins see everything.
- Bidders see their own EMD payments and refunds at `GET /api/me/emd` (My bids, "EMD payments" tab). The watchlist was removed from the UI; `/api/lots/[id]/watch` remains but is unused.

## Hosting

Vercel project `360watts-auctions` (team `360watts-projects`), function region `sin1` (`vercel.json`), database Neon Postgres (env vars prefixed `NEON_DATABASE_`, read automatically). Production sets `DB_POOL=3`; `ALLOW_DEMO_RESET` was removed from Production on Oct 17 and the demo data wiped (one admin remains). Schema changes only run when `VERSION` in `src/server/db.ts` is bumped (now 9). Deploy from this folder with `vercel --prod`; roll back with `vercel rollback`. Not Git-connected.
