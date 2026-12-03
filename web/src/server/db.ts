// Postgres. Set DATABASE_URL. Tables are created on first use (idempotent), so there is no separate migration step.
// Optional: ADMIN_USERNAME / ADMIN_PASSWORD create the first admin on an empty database.
// ALLOW_DEMO_RESET=1 (anyone) or =admin (admins only) seeds, and lets /api/dev/reset reseed, the demo data. It WIPES the database: never set it once real data exists.
import postgres, { type Sql } from "postgres";
import type { Role } from "@/lib/types";
import { hashPassword } from "./password";
import { seedDemo } from "./seed";

/** The signed-in user as the server sees them (no password, no photo). */
export interface UserRec { id: string; name: string; username: string; role: Role; active: boolean; verifiedOn: number; email?: string; phone?: string; city?: string; address?: string }

// "1": anyone may reset (local runs and browser tests). "admin": only a signed-in admin may (the hosted pitch demo).
export const demoEnabled = ["1", "admin"].includes(process.env.ALLOW_DEMO_RESET ?? "");

const g = globalThis as unknown as { __sql?: Sql; __ready?: Promise<void> };

// bigint columns hold epoch milliseconds and rupees, both well inside Number's safe range.
// The Vercel Marketplace adds the Neon variables with a prefix (NEON_DATABASE_DATABASE_URL), so match on the ending.
// The pooled URL is the one ending in DATABASE_URL; the direct one ends in _UNPOOLED and is never picked.
const URL = process.env.DATABASE_URL ?? process.env[Object.keys(process.env).find((k) => /DATABASE_URL$/.test(k) && process.env[k]) ?? ""] ?? "";
const sql = (g.__sql ??= postgres(URL, {
  prepare: false, // required behind a transaction pooler such as Neon's pooled URL
  max: Number(process.env.DB_POOL ?? 10), // serverless hosts often want this low
  transform: { column: { from: postgres.toCamel } },
  types: { bigint: { to: 20, from: [20], parse: Number, serialize: String } },
}));

/** Moves old property types to the new ones and fills example details on demo lots. Safe to run again. */
const FIX = `
-- Property types: plots became vacant land, houses are bungalows or villas, commercial listings are no longer offered (hidden, not deleted).
update lots set type = 'Plots' where type in ('Residential plot', 'Vacant land');
update lots set type = case when title ilike '%villa%' then 'Independent villa' else 'Independent bungalow' end where type = 'Independent house';
update lots set hidden = true where type = 'Commercial';
update saved_search set type = 'Plots' where type in ('Residential plot', 'Vacant land');
update saved_search set type = '' where type in ('Independent house', 'Commercial');
-- Demo plots saved with a building legal value get a plot one again.
update lots set facts = facts - 'Legal' where demo and type = 'Plots' and facts->>'Legal' not in ('Nil Encumbrance Certificate (EC)', 'Patta / Chitta / Khata Registration', 'Non-Agricultural (NA) Conversion Order');
-- Demo lots saved with the first set of detail values get them again in the current set.
update lots set facts = facts - 'Shastra' - 'Age' - 'Availability' - 'Legal' where demo and facts->>'Legal' in ('Certified', 'Yet to be verified');
-- Demo lots only: example features and details, so the new filters have something to match. Real listings are filled in by the admin.
update lots set
  amenities = case
    when type in ('Apartment', 'Independent villa') then case id % 3
      when 0 then '["Gated community","Children''s park","Gym / sports hall","24×7 security","Power backup"]'::jsonb
      when 1 then '["Swimming pool","Community hall","Street light","24×7 RO water","24×7 security"]'::jsonb
      else '["Gated community","Convenience store","Swimming pool","Power backup","24×7 security"]'::jsonb end
    when type = 'Independent bungalow' then case id % 2 when 0 then '["Garden","Swimming pool","24×7 security"]'::jsonb else '["Garden","24×7 RO water","Power backup"]'::jsonb end
    else case id % 3 when 0 then '["Housing site"]'::jsonb when 1 then '["Commercial land"]'::jsonb else '["Agri land"]'::jsonb end end,
  facts = jsonb_build_object('Shastra', (array['Vastu','Manaiyadi','Vedic'])[1 + id % 3], 'Age', (array['New','Old'])[1 + id % 2],
    'Availability', (array['Ready-to-move in','Construction completed','Construction on-going','Construction-to-start'])[1 + (id / 2) % 4],
    'Legal', case when type = 'Plots' then (array['Nil Encumbrance Certificate (EC)','Patta / Chitta / Khata Registration','Non-Agricultural (NA) Conversion Order'])[1 + (id / 3) % (case when id % 3 = 2 then 2 else 3 end)]
      else (array['Occupancy Certificate (OC)','Completion Certificate (CC)','DTCP Approval','RERA Approval','Yet-to-be-verified'])[1 + (id / 3) % 5] end) || facts
  where demo and not facts ? 'Legal' and type <> 'Commercial';
`;

const DDL = `
create sequence if not exists bid_seq;

create sequence if not exists payment_seq;
create sequence if not exists app_seq start 101;
create sequence if not exists bidder_seq start 1001;

create table if not exists users (
  id text primary key, name text not null, username text not null, password text not null,
  role text not null check (role in ('admin','bidder')), active boolean not null default true,
  verified_on bigint not null, email text, phone text, city text, address text, avatar text);
create unique index if not exists users_username on users (lower(username));

create table if not exists sessions (
  token text primary key, user_id text not null references users on delete cascade, created bigint not null);

create table if not exists lots (
  id serial primary key, title text not null, type text not null, city text not null, locality text not null default '',
  address text not null, description text not null default '', art text not null,
  facts jsonb not null default '{}', amenities jsonb not null default '[]',
  base bigint not null, step bigint not null, emd bigint not null,
  starts_at bigint not null, ends_at bigint not null, orig_end bigint not null, extend_min int not null default 5,
  inspection text not null default '', views int not null default 0,
  visibility text not null default 'public' check (visibility in ('public','private')),
  invited text[] not null default '{}', check (ends_at > starts_at));

alter table lots add column if not exists map_url text not null default '';
alter table lots add column if not exists media jsonb not null default '[]';
alter table lots drop column if exists photos;
alter table lots add column if not exists draft boolean not null default false;
alter table lots add column if not exists state text not null default '';
alter table lots add column if not exists demo boolean not null default false;
alter table lots add column if not exists hidden boolean not null default false;
alter table lots add column if not exists announced boolean not null default false;
update lots set state = case city when 'Chennai' then 'Tamil Nadu' when 'Coimbatore' then 'Tamil Nadu' when 'Hyderabad' then 'Telangana' when 'Kochi' then 'Kerala' else state end where state = '';

-- Bids are the legal record: never updated or deleted, and a lot cannot be deleted once it has any.
create table if not exists bids (
  id text primary key default 'b' || nextval('bid_seq'),
  lot_id int not null references lots on delete restrict, user_id text not null references users,
  amount bigint not null, at bigint not null, extended boolean not null default false,
  unique (lot_id, amount));
create index if not exists bids_lot on bids (lot_id, amount desc);

create table if not exists watch (
  user_id text not null references users on delete cascade, lot_id int not null references lots on delete cascade,
  primary key (user_id, lot_id));

create table if not exists emd (
  user_id text not null references users, lot_id int not null references lots on delete restrict,
  state text not null check (state in ('pending','paid')), primary key (user_id, lot_id));

create table if not exists payments (
  id text primary key default 'p' || nextval('payment_seq'),
  lot_id int not null references lots on delete restrict, bidder_id text not null references users,
  amount bigint not null, utr text not null, at bigint not null,
  status text not null check (status in ('pending','verified')), unique (bidder_id, lot_id),
  refund text check (refund in ('due','retained','refunded','forfeited')));

create table if not exists applications (
  id text primary key default 'A-' || nextval('app_seq'),
  name text not null, email text not null, phone text not null, city text not null, submitted bigint not null,
  checks jsonb not null, status text not null default 'open' check (status in ('open','approved','rejected')));

-- Property owners and developers who want to sell. The company follows up by phone or email.
create table if not exists enquiries (
  id serial primary key, name text not null, email text not null, phone text not null,
  seller_type text not null check (seller_type in ('owner','developer')), property text not null, city text not null,
  expected_price text not null default '', submitted bigint not null,
  status text not null default 'new' check (status in ('new','contacted','listed','closed')));
alter table enquiries add column if not exists details jsonb not null default '{}';
alter table enquiries add column if not exists company text not null default '';
-- Buyers who could not find a property send the same row with seller_type 'buyer': property = what they want, expected_price = budget.
alter table enquiries drop constraint if exists enquiries_seller_type_check;
alter table enquiries add constraint enquiries_seller_type_check check (seller_type in ('owner','developer','buyer'));

-- What happens after close. Created lazily the first time an admin looks (see settleEnded in ops.ts).
create table if not exists settlements (
  lot_id int primary key references lots on delete cascade, winner_id text references users,
  amount bigint not null default 0, emd_paid bigint not null default 0, deposit_amount bigint not null default 0, balance_amount bigint not null default 0,
  deposit_due_at bigint not null, balance_due_at bigint, created bigint not null,
  status text not null check (status in ('no_sale','awaiting_deposit','awaiting_balance','completed','defaulted')));

-- Who did what, and when. Append only.
create table if not exists audit (
  id bigserial primary key, actor text not null, action text not null, target text not null, detail jsonb not null default '{}', at bigint not null);

-- Failed-login and form-spam counters.
create table if not exists throttle (key text primary key, n int not null, reset_at bigint not null);

create table if not exists meta (key text primary key, value text not null);

alter table payments add column if not exists refund_ref text;
alter table payments add column if not exists mode text not null default 'transfer';
alter table payments add column if not exists refund_mode text;
update payments set mode = 'other' where utr = 'Recorded by company';
alter table settlements add column if not exists deposit_mode text;
alter table settlements add column if not exists deposit_ref text;
alter table settlements add column if not exists deposit_at bigint;
alter table settlements add column if not exists balance_mode text;
alter table settlements add column if not exists balance_ref text;
alter table settlements add column if not exists balance_at bigint;
alter table payments add column if not exists refunded_at bigint;
alter table users add column if not exists address text;
alter table applications add column if not exists address text;

create table if not exists presence (
  lot_id int not null references lots on delete cascade, user_id text not null references users on delete cascade,
  seen bigint not null, primary key (lot_id, user_id));

-- Auto-bid: the most a bidder will pay. Only the bidder ever sees it.
create table if not exists autobid (
  lot_id int not null references lots on delete cascade, user_id text not null references users on delete cascade,
  cap bigint not null, at bigint not null, primary key (lot_id, user_id));

-- "Emailed already" markers, so a reminder or notice goes out once. kind: closing, won, saved.
create table if not exists notified (
  user_id text not null references users on delete cascade, lot_id int not null references lots on delete cascade,
  kind text not null, at bigint not null, primary key (user_id, lot_id, kind));

-- Saved searches: any filter left empty matches everything. band is a price band key (see inBand in lib/auction.ts).
create table if not exists saved_search (
  id serial primary key, user_id text not null references users on delete cascade,
  q text not null default '', city text not null default '', type text not null default '', band text not null default '');

-- Phones and browsers that asked for push notices. endpoint is the browser's own address for this subscription.
create table if not exists push_sub (
  endpoint text primary key, user_id text not null references users on delete cascade,
  p256dh text not null, auth text not null, at bigint not null);
${FIX}`;

// Bump when DDL changes. A matching version skips the DDL, which keeps cold starts fast.
const VERSION = "22";

async function migrate() {
  const [t] = await sql<{ t: string | null }[]>`select to_regclass('meta') as t`;
  if (t.t) { const [v] = await sql<{ value: string }[]>`select value from meta where key = 'schema'`; if (v?.value === VERSION) return; }
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(360)`; // two instances starting together must not race on CREATE
    await tx.unsafe(DDL);
    await tx`insert into meta (key, value) values ('schema', ${VERSION}) on conflict (key) do update set value = excluded.value`;
    const [{ n }] = await tx<{ n: number }[]>`select count(*) as n from users`;
    if (n > 0) return;
    if (demoEnabled) { await seedDemo(tx as unknown as Sql); await tx.unsafe(FIX); }
    else if (process.env.ADMIN_PASSWORD) {
      await tx`insert into users (id, name, username, password, role, verified_on)
        values ('A-1', '360watts', ${process.env.ADMIN_USERNAME ?? "admin"}, ${await hashPassword(process.env.ADMIN_PASSWORD)}, 'admin', ${Date.now()})`;
    }
  });
}

/** The connection, once the tables exist. */
export async function db(): Promise<Sql> {
  if (!URL) throw new Error("No database: set DATABASE_URL to a Postgres connection string (see README).");
  g.__ready ??= migrate().catch((e) => { g.__ready = undefined; throw e; });
  await g.__ready;
  return sql;
}
