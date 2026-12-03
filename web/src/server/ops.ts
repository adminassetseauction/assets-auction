import crypto from "node:crypto";
import type { Sql } from "postgres";
import { BANDS, MAX_JUMP, bidProblem, extendedEnd, inBand, lotStatus, minNextBid } from "@/lib/auction";
import { PROPERTY_TYPES } from "@/lib/types";
import type { Application, Bid, Enquiry, EnquiryDetails, Role, EmdPayment, EmdState, Lot, LotDetail, LotSummary, Person, PublicLotDetail, SavedSearch, Settlement, SoonLot, SoonLotDetail, User, Win } from "@/lib/types";
import { mediaProblem } from "@/lib/media";
import { minPhotos } from "./validate";
import { db, demoEnabled, type UserRec } from "./db";
import { insertDemoLots } from "./demo";
import { seedDemo } from "./seed";
import { checkPassword, hashPassword } from "./password";

/** Lot ids come from the URL; anything that is not a plain positive int4 can never match, and must not reach the database. */
const validId = (id: number) => Number.isInteger(id) && id > 0 && id < 2 ** 31;

const SESSION_MS = 7 * 86_400_000;
const asSql = (tx: unknown) => tx as Sql;
/** Only a hash of the session token is stored, so a copy of the database cannot be used to sign in. */
const tokenHash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

// ---------- audit and rate limits ----------
/** Append a line to the audit trail: who did what to what. Pass the transaction when inside one, so it commits or fails with the change. */
const audit = (q: Sql, actor: string, action: string, target: string, detail: object = {}) =>
  q`insert into audit (actor, action, target, detail, at) values (${actor}, ${action}, ${target}, ${q.json(detail as never)}, ${Date.now()})`;

export async function auditTrail(limit = 200) {
  const q = await db();
  return q<{ id: number; actor: string; action: string; target: string; detail: object; at: number }[]>`select id, actor, action, target, detail, at from audit order by id desc limit ${limit}`;
}

/** Has this key used up its allowance in the current window? */
async function throttled(q: Sql, key: string, limit: number) {
  const [r] = await q<{ n: number }[]>`select n from throttle where key = ${key} and reset_at > ${Date.now()}`;
  return !!r && r.n >= limit;
}
/** Count one use against a key. The window starts at the first use. */
async function strike(q: Sql, key: string, windowMs: number) {
  const now = Date.now();
  await q`delete from throttle where reset_at < ${now}`;
  await q`insert into throttle (key, n, reset_at) values (${key}, 1, ${now + windowMs})
    on conflict (key) do update set n = throttle.n + 1`;
}
const LOGIN_TRIES = 5, LOGIN_TRIES_PER_IP = 30, LOCK_MS = 15 * 60_000;

// ---------- sessions ----------
const toUser = (u: User & { avatar?: string | null }): User => ({ ...u, email: u.email ?? undefined, phone: u.phone ?? undefined, city: u.city ?? undefined, avatar: u.avatar ?? undefined });

/** Full profile including the photo (kept out of the per-request user because it can be large). */
export async function profile(id: string): Promise<User> {
  const q = await db();
  const [u] = await q<User[]>`select id, name, username, role, email, phone, city, verified_on, avatar from users where id = ${id}`;
  return toUser(u);
}

/** null: wrong details. "locked": too many wrong tries, wait 15 minutes. */
/** `as` is the tab the person chose on the login page. A right password on the wrong tab is refused with the role it belongs to, and no session is made. */
export async function login(username: string, password: string, ip = "local", as?: Role): Promise<{ token: string; user: User } | { wrong: Role } | null | "locked"> {
  const q = await db(), name = `login:${username.trim().toLowerCase()}`, byIp = `login-ip:${ip}`;
  if ((await throttled(q, name, LOGIN_TRIES)) || (await throttled(q, byIp, LOGIN_TRIES_PER_IP))) return "locked";
  const [u] = await q<{ id: string; password: string; role: Role }[]>`select id, password, role from users where lower(username) = lower(${username.trim()}) and active`;
  if (!u || !(await checkPassword(password, u.password))) {
    await strike(q, name, LOCK_MS); await strike(q, byIp, LOCK_MS);
    return null;
  }
  await q`delete from throttle where key = ${name}`;
  if (as && u.role !== as) return { wrong: u.role };
  const token = crypto.randomUUID();
  await q`insert into sessions (token, user_id, created) values (${tokenHash(token)}, ${u.id}, ${Date.now()})`;
  return { token, user: await profile(u.id) };
}

export async function logout(token: string | undefined) {
  if (!token) return;
  const q = await db();
  await q`delete from sessions where token = ${tokenHash(token)}`;
}

export async function userForToken(token: string | undefined): Promise<UserRec | null> {
  const q = await db();
  // Local testing only: DEV_AS=<username> signs every request in as that user. Never honoured in production.
  if (process.env.DEV_AS && process.env.NODE_ENV !== "production") {
    const [d] = await q<UserRec[]>`select id, name, username, role, active, verified_on, email, phone, city from users where lower(username) = lower(${process.env.DEV_AS}) and active`;
    return d ?? null;
  }
  if (!token) return null;
  const [u] = await q<UserRec[]>`select u.id, u.name, u.username, u.role, u.active, u.verified_on, u.email, u.phone, u.city
    from sessions s join users u on u.id = s.user_id where s.token = ${tokenHash(token)} and u.active and s.created > ${Date.now() - SESSION_MS}`;
  return u ?? null;
}

export const MAX_AVATAR_CHARS = 150_000;
/** Save or remove your profile photo (a small, already-cropped image kept as a data URL). */
export async function setAvatar(uid: string, image: string | null): Promise<string | null> {
  if (image !== null) {
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return "Choose a JPG, PNG or WebP image.";
    if (image.length > MAX_AVATAR_CHARS) return "That photo is too large. Choose a smaller one.";
  }
  const q = await db();
  await q`update users set avatar = ${image} where id = ${uid}`;
  return null;
}

/** Change your own password. Your other devices are signed out; this one stays signed in. */
export async function changePassword(uid: string, token: string | undefined, current: string, next: string): Promise<string | null> {
  const q = await db();
  const [u] = await q<{ password: string }[]>`select password from users where id = ${uid}`;
  if (!u || !(await checkPassword(current, u.password))) return "Your current password is not right.";
  if (next === current) return "Choose a new password that is different from the current one.";
  await q`update users set password = ${await hashPassword(next)} where id = ${uid}`;
  await q`delete from sessions where user_id = ${uid} and token <> ${token ? tokenHash(token) : ""}`;
  return null;
}

// ---------- reading lots ----------
const cols = (q: Sql) => q`l.id, l.title, l.type, l.city, l.state, l.locality, l.address, l.map_url, l.description, l.art, l.facts, l.amenities, l.media,
  l.base, l.step, l.emd, l.starts_at as start, l.ends_at as "end", l.orig_end, l.extend_min, l.inspection, l.views, l.visibility, l.invited, l.draft, l.announced, l.demo, l.hidden`;

/** Admins see every listing. Bidders see public ones, and private ones only when invited. */
async function summaries(u: UserRec, id?: number): Promise<LotSummary[]> {
  if (id !== undefined && !validId(id)) return [];
  const q = await db();
  const rows = await q<LotSummary[]>`select ${cols(q)}, t.amount as highest, t.user_id as leader_id, tu.name as leader_name,
      (select count(distinct user_id) from bids where lot_id = l.id) as participants,
      (select count(*) from bids where lot_id = l.id) as bid_count,
      (select max(amount) from bids where lot_id = l.id and user_id = ${u.id}) as my_bid,
      exists (select 1 from watch w where w.lot_id = l.id and w.user_id = ${u.id}) as watching
    from lots l
    left join lateral (select amount, user_id from bids where lot_id = l.id order by amount desc limit 1) t on true
    left join users tu on tu.id = t.user_id
    where (${u.role === "admin"}::boolean or (not l.draft and not l.hidden and (l.visibility = 'public' or ${u.id} = any(l.invited))))
      and (${id ?? null}::int is null or l.id = ${id ?? null}::int)
    order by l.starts_at, l.id`;
  // Bidders are told only the district and state; the street address and locality stay with the company.
  // The full property details (facts, amenities, documents, description, inspection) are for the company only.
  // Bidders never learn who the other bidders are: the leader is shown only when it is themselves, and the bid history carries usernames only.
  return rows.map((r) => (u.role === "admin" ? r : { ...r, invited: [], locality: "", address: "", mapUrl: "", facts: {}, amenities: [], description: "", inspection: "",
    leaderId: r.leaderId === u.id ? u.id : null, leaderName: r.leaderId === u.id ? r.leaderName : null }));
}

export const lots = (u: UserRec) => summaries(u);

/** What a visitor who is not signed in may see: public, published, not yet closed. No locality, address, description or bidder detail. */
export async function publicLots() {
  const q = await db();
  return q<Pick<LotSummary, "id" | "title" | "type" | "city" | "state" | "art" | "media" | "base" | "start" | "end" | "highest" | "participants" | "facts" | "emd" | "amenities">[]>`
    select l.id, l.title, l.type, l.city, l.state, l.art, l.media, l.facts, l.amenities, l.emd, l.base, l.starts_at as start, l.ends_at as "end",
      (select max(amount) from bids where lot_id = l.id) as highest,
      (select count(distinct user_id) from bids where lot_id = l.id) as participants
    from lots l where not l.draft and not l.hidden and l.visibility = 'public' and l.ends_at > ${Date.now()}::bigint
    order by l.ends_at, l.id`;
}

/** Listings the admin announced on the landing page before setting a price or dates. A separate list, because everything in publicLots has both. */
export async function soonLots() {
  const q = await db();
  return q<SoonLot[]>`select id, title, type, city, state, art, media, facts, amenities from lots
    where draft and announced and not hidden and visibility = 'public' order by id desc`;
}

/** One announced listing for its own page: the same rules as soonLots, plus the description. Still no price, dates or address. */
export async function soonLot(id: number) {
  if (!validId(id)) return undefined;
  const q = await db();
  const [l] = await q<SoonLotDetail[]>`select id, title, type, city, state, art, media, description, facts, amenities from lots
    where id = ${id} and draft and announced and not hidden and visibility = 'public'`;
  return l;
}

/** One public listing for the logged-out lot page: the same rules as publicLots, plus what a bidder reads before deciding. */
export async function publicLot(id: number) {
  if (!validId(id)) return undefined;
  const q = await db();
  const [l] = await q<PublicLotDetail[]>`
    select l.id, l.title, l.type, l.city, l.state, l.description, l.art, l.facts, l.amenities, l.media, l.base, l.step, l.emd, l.extend_min,
      l.starts_at as start, l.ends_at as "end",
      (select max(amount) from bids where lot_id = l.id) as highest,
      (select count(distinct user_id) from bids where lot_id = l.id) as participants
    from lots l where l.id = ${id} and not l.draft and not l.hidden and l.visibility = 'public'`;
  return l;
}

/** Count one look at the listing page. */
export async function countView(id: number) {
  if (!validId(id)) return;
  const q = await db();
  await q`update lots set views = views + 1 where id = ${id}`;
}

export async function detail(u: UserRec, id: number): Promise<LotDetail | undefined> {
  const [l] = await summaries(u, id);
  if (!l) return undefined;
  const q = await db();
  const [bids, [o], [e], [c], [a]] = await Promise.all([
    q<Bid[]>`select b.id, b.lot_id, b.user_id as by, ${u.role === "admin" ? q`x.name` : q`x.username`} as by_name, b.amount, b.at, b.extended
      from bids b join users x on x.id = b.user_id where b.lot_id = ${id} order by b.amount desc limit 30`,
    q<{ n: number }[]>`select count(*) as n from presence p join users x on x.id = p.user_id
      where p.lot_id = ${id} and x.role = 'bidder' and p.seen > ${Date.now() - PRESENCE_MS}`,
    q<{ state: EmdState }[]>`select state from emd where user_id = ${u.id} and lot_id = ${id}`,
    q<{ n: number }[]>`select coalesce(sum(amount), 0) as n from payments where lot_id = ${id} and status = 'verified'`,
    q<{ cap: number }[]>`select cap from autobid where lot_id = ${id} and user_id = ${u.id}`,
  ]);
  return { ...l, bids: u.role === "admin" ? bids : bids.map((b) => ({ ...b, by: b.by === u.id ? u.id : "" })), online: o.n, emdCollected: u.role === "admin" ? c.n : 0, emdState: e ? (e.state as EmdState) : "none", myAutoCap: a?.cap ?? null, now: Date.now() };
}

/** A watcher counts as online this long after their last check-in. */
export const PRESENCE_MS = 20_000;

/** Mark a bidder as watching this lot right now (feeds "Online now"). */
export async function touch(u: UserRec, lotId: number) {
  if (u.role !== "bidder") return;
  const q = await db(), now = Date.now();
  await q`insert into presence (lot_id, user_id, seen) values (${lotId}, ${u.id}, ${now})
    on conflict (lot_id, user_id) do update set seen = excluded.seen`;
  await q`delete from presence where lot_id = ${lotId} and seen < ${now - 60_000}`;
}

// ---------- bidding ----------
/** outbid: everyone who lost the lead during this bid (see outbidNotice). amount: the highest bid once any auto-bids have answered. */
export type BidResult = { ok: true; outbid: string[]; amount: number } | { ok: false; status: number; error: string; min?: number };

/** The lot row, locked so simultaneous bids and auto-bid changes take turns, each judged against the true highest bid. Empty when the bidder may not see it. */
const lockLot = (tx: Sql, lotId: number, u: UserRec) => tx<Lot[]>`select ${cols(tx)} from lots l
  where l.id = ${lotId} and not l.draft and (${u.role === "admin"}::boolean or (not l.hidden and (l.visibility = 'public' or ${u.id} = any(l.invited)))) for update`;

/** The database clock decides, so app servers with drifting clocks cannot disagree about who was in time. */
const dbNow = async (tx: Sql) => (await tx<{ now: number }[]>`select (extract(epoch from clock_timestamp()) * 1000)::bigint as now`)[0].now;

type Top = { amount: number; userId: string };

/**
 * Let auto-bids answer. Each bidder with a limit bids for themselves, one step above whoever they must beat and never above their limit.
 * The highest limit wins at one step over the next highest (or at its own limit if that is lower); equal limits: whoever set theirs first.
 * Limits are never shown. Only the bids that decide the result are recorded, so a long contest is a handful of rows, not hundreds.
 */
async function autoBids(tx: Sql, l: Lot, top: Top | null, now: number): Promise<{ lost: string[]; top: Top | null }> {
  const grid = (x: number) => l.base + Math.floor((x - l.base) / l.step) * l.step;
  const caps = (await tx<{ userId: string; cap: number }[]>`select a.user_id, a.cap from autobid a join users u on u.id = a.user_id
    where a.lot_id = ${l.id} and u.active and exists (select 1 from emd where user_id = a.user_id and lot_id = ${l.id} and state = 'paid') order by a.at, a.user_id`)
    .map((a) => ({ ...a, cap: grid(a.cap) }));
  const lost = new Set<string>();
  let end = l.end;
  for (;;) {
    const price = top?.amount ?? l.base - l.step, lead = top?.userId;
    const w = caps.filter((c) => c.userId !== lead && c.cap >= price + l.step).sort((a, b) => b.cap - a.cap)[0]; // sort is stable: earlier first
    if (!w) break;
    const mine = caps.find((c) => c.userId === lead);
    // The leader's own limit defends when it is at least as high; otherwise the challenger takes the lead.
    const [who, amount] = mine && mine.cap >= w.cap ? [mine, Math.min(mine.cap, w.cap + l.step)]
      : [w, Math.min(w.cap, Math.max(price, ...caps.filter((c) => c.userId !== w.userId).map((c) => c.cap)) + l.step)];
    const e = extendedEnd({ end, origEnd: l.origEnd, extendMin: l.extendMin }, now);
    await tx`insert into bids (lot_id, user_id, amount, at, extended) values (${l.id}, ${who.userId}, ${amount}, ${now}, ${e !== null})`;
    if (e) { end = e; await tx`update lots set ends_at = ${e} where id = ${l.id}`; }
    if (lead && who.userId !== lead) lost.add(lead);
    top = { amount, userId: who.userId };
  }
  if (top) lost.delete(top.userId);
  return { lost: [...lost], top };
}

/** Set (or, with null, remove) your auto-bid limit on a live lot. If it beats the current bid, the bidding happens now. */
export async function setAutoBid(lotId: number, u: UserRec, cap: number | null): Promise<BidResult> {
  if (!validId(lotId)) return { ok: false, status: 404, error: "Auction not found." };
  const q = await db();
  return q.begin(async (t): Promise<BidResult> => {
    const tx = asSql(t);
    const [l] = await lockLot(tx, lotId, u);
    if (!l) return { ok: false, status: 404, error: "Auction not found." };
    if (u.role !== "bidder") return { ok: false, status: 403, error: "Only bidders can bid." };
    const [top] = await tx<Top[]>`select amount, user_id from bids where lot_id = ${lotId} order by amount desc limit 1`;
    if (cap === null) {
      await tx`delete from autobid where lot_id = ${lotId} and user_id = ${u.id}`;
      return { ok: true, outbid: [], amount: top?.amount ?? 0 };
    }
    const [paid] = await tx`select 1 from emd where user_id = ${u.id} and lot_id = ${lotId} and state = 'paid'`;
    if (!paid) return { ok: false, status: 403, error: "Pay the earnest money and wait for confirmation before bidding." };
    const now = await dbNow(tx);
    if (now < l.start) return { ok: false, status: 400, error: "Bidding has not opened yet." };
    if (now >= l.end) return { ok: false, status: 400, error: "This auction has closed." };
    const min = minNextBid(l, top?.amount ?? null);
    if (!Number.isSafeInteger(cap)) return { ok: false, status: 400, error: "Enter a whole-rupee amount." };
    if (cap < min) return { ok: false, status: 400, error: `Your limit must be at least ₹${min.toLocaleString("en-IN")}, the next bid.`, min };
    if (cap > MAX_JUMP * (top?.amount ?? l.base)) return { ok: false, status: 400, error: `That limit is more than ${MAX_JUMP} times the current price. Check the amount.` };
    await tx`insert into autobid (lot_id, user_id, cap, at) values (${lotId}, ${u.id}, ${cap}, ${now})
      on conflict (lot_id, user_id) do update set cap = excluded.cap, at = excluded.at`;
    const auto = await autoBids(tx, l, top ?? null, now);
    return { ok: true, outbid: auto.lost, amount: auto.top?.amount ?? 0 };
  });
}

export async function placeBid(lotId: number, u: UserRec, amount: number): Promise<BidResult> {
  if (!validId(lotId)) return { ok: false, status: 404, error: "Auction not found." };
  const q = await db();
  return q.begin(async (t): Promise<BidResult> => {
    const tx = asSql(t);
    const [l] = await lockLot(tx, lotId, u);
    if (!l) return { ok: false, status: 404, error: "Auction not found." };
    if (u.role !== "bidder") return { ok: false, status: 403, error: "Only bidders can bid." };
    const [paid] = await tx`select 1 from emd where user_id = ${u.id} and lot_id = ${lotId} and state = 'paid'`;
    if (!paid) return { ok: false, status: 403, error: "Pay the earnest money and wait for confirmation before bidding." };
    const [top] = await tx<Top[]>`select amount, user_id from bids where lot_id = ${lotId} order by amount desc limit 1`;
    if (top?.userId === u.id) return { ok: false, status: 409, error: "You are already the highest bidder." };
    const now = await dbNow(tx);
    const highest = top?.amount ?? null;
    const problem = bidProblem(l, highest, amount, now);
    if (problem) return { ok: false, status: problem.startsWith("Outbid") ? 409 : 400, error: problem, min: minNextBid(l, highest) };
    const end = extendedEnd(l, now);
    await tx`insert into bids (lot_id, user_id, amount, at, extended) values (${lotId}, ${u.id}, ${amount}, ${now}, ${end !== null})`;
    if (end) await tx`update lots set ends_at = ${end} where id = ${lotId}`;
    const auto = await autoBids(tx, { ...l, end: end ?? l.end }, { amount, userId: u.id }, now);
    return { ok: true, outbid: [...new Set([...(top ? [top.userId] : []), ...auto.lost])].filter((id) => id !== auto.top?.userId), amount: auto.top!.amount };
  });
}

/** Who to tell about losing the lead, at most once per lot every 10 minutes so a bidding war does not flood their inbox. */
export async function outbidNotice(lotId: number, uid: string) {
  const q = await db(), key = `outbid:${lotId}:${uid}`;
  if (await throttled(q, key, 1)) return null;
  const [r] = await q<{ email: string | null; name: string; title: string; end: number }[]>`select u.email, u.name, l.title, l.ends_at as end
    from users u, lots l where u.id = ${uid} and u.active and l.id = ${lotId}`;
  if (!r) return null;
  await strike(q, key, 10 * 60_000);
  return r;
}

export async function toggleWatch(u: UserRec, lotId: number): Promise<boolean> {
  if (!(await summaries(u, lotId)).length) return false;
  const q = await db();
  const gone = await q`delete from watch where user_id = ${u.id} and lot_id = ${lotId} returning 1`;
  if (gone.length) return false;
  await q`insert into watch (user_id, lot_id) values (${u.id}, ${lotId}) on conflict do nothing`;
  return true;
}

// ---------- email notices ----------
/** Mark "this was emailed" before sending, so it goes out once even when two requests run together. */
const claim = async (q: Sql, uid: string, lotId: number, kind: string) =>
  (await q`insert into notified (user_id, lot_id, kind, at) values (${uid}, ${lotId}, ${kind}, ${Date.now()}) on conflict do nothing returning 1`).length > 0;

type Due = { userId: string; email: string | null; name: string; id: number; title: string; end: number; price: number };
/**
 * Emails owed right now: a reminder to everyone watching or bidding on a lot that closes within the hour,
 * and the next steps for each new winner. Claimed first, so each goes out once. Up to 100 reminders per call.
 */
export async function dueNotices() {
  const q = await db(), now = Date.now();
  await settleEnded(q);
  const closing = await q<Due[]>`with n as (
      insert into notified (user_id, lot_id, kind, at)
      select x.user_id, l.id, 'closing', ${now}::bigint from lots l
        cross join lateral (select user_id from watch where lot_id = l.id union select user_id from bids where lot_id = l.id) x
        join users u on u.id = x.user_id and u.active
      where not l.draft and not l.hidden and l.starts_at <= ${now}::bigint and l.ends_at > ${now}::bigint and l.ends_at <= ${now + 3_600_000}::bigint
      limit 100 on conflict do nothing returning user_id, lot_id)
    select n.user_id, u.email, u.name, l.id, l.title, l.ends_at as end, coalesce((select max(amount) from bids where lot_id = l.id), l.base) as price
    from n join users u on u.id = n.user_id join lots l on l.id = n.lot_id`;
  const won = await q<(Win & { userId: string; email: string | null; name: string })[]>`with n as (
      insert into notified (user_id, lot_id, kind, at)
      select s.winner_id, s.lot_id, 'won', ${now}::bigint from settlements s join users u on u.id = s.winner_id
      where s.status = 'awaiting_deposit' and s.deposit_due_at > ${now}::bigint
      on conflict do nothing returning user_id, lot_id)
    select n.user_id, u.email, u.name, s.lot_id, l.title as lot_title, s.amount, s.emd_paid, s.deposit_amount, s.balance_amount, s.deposit_due_at, s.balance_due_at, s.status
    from n join users u on u.id = n.user_id join settlements s on s.lot_id = n.lot_id join lots l on l.id = n.lot_id`;
  return { closing, won };
}

/** True at most once a minute: the sweep that runs on ordinary page loads when no scheduler calls it. */
export async function sweepDue(): Promise<boolean> {
  const q = await db();
  if (await throttled(q, "sweep", 1)) return false;
  await strike(q, "sweep", 60_000);
  return true;
}

// ---------- saved searches ----------
const MAX_SEARCHES = 10;

export async function savedSearches(uid: string): Promise<SavedSearch[]> {
  const q = await db();
  return q<SavedSearch[]>`select id, q, city, type, band from saved_search where user_id = ${uid} order by id`;
}

export async function saveSearch(uid: string, f: { q?: unknown; city?: unknown; type?: unknown; band?: unknown }): Promise<SavedSearch | string> {
  const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 80) : "");
  const s = { q: str(f.q), city: str(f.city), type: str(f.type), band: str(f.band) };
  if (s.type && !(PROPERTY_TYPES as readonly string[]).includes(s.type)) return "Choose a property type from the list.";
  if (s.band && !(s.band in BANDS)) return "Choose a price range from the list.";
  if (!s.q && !s.city && !s.type && !s.band) return "Pick a city, type, price range or search word first.";
  const q = await db();
  const [same] = await q<SavedSearch[]>`select id, q, city, type, band from saved_search where user_id = ${uid} and q = ${s.q} and city = ${s.city} and type = ${s.type} and band = ${s.band}`;
  if (same) return same;
  const [{ n }] = await q<{ n: number }[]>`select count(*) as n from saved_search where user_id = ${uid}`;
  if (n >= MAX_SEARCHES) return `You can save up to ${MAX_SEARCHES} searches. Remove one first.`;
  const [r] = await q<SavedSearch[]>`insert into saved_search (user_id, q, city, type, band) values (${uid}, ${s.q}, ${s.city}, ${s.type}, ${s.band}) returning id, q, city, type, band`;
  return r;
}

export async function deleteSearch(uid: string, id: number): Promise<boolean> {
  const q = await db();
  return (await q`delete from saved_search where id = ${Number.isInteger(id) ? id : 0} and user_id = ${uid} returning 1`).length > 0;
}

/** Bidders with a saved search that a newly published lot fits, each claimed so they hear about a lot once. */
export async function newLotHits(lotId: number) {
  if (!validId(lotId)) return [];
  const q = await db(), l = await lotById(lotId);
  if (!l || l.draft || l.hidden || l.end <= Date.now()) return [];
  const rows = await q<{ userId: string; email: string | null; name: string; band: string }[]>`select s.user_id, u.email, u.name, s.band
    from saved_search s join users u on u.id = s.user_id and u.active
    where (${l.visibility} = 'public' or s.user_id = any(${q.array(l.invited)}::text[]))
      and (s.q = '' or position(lower(s.q) in lower(${`${l.title} ${l.city} ${l.state}`})) > 0)
      and (s.city = '' or lower(s.city) = lower(${l.city})) and (s.type = '' or s.type = ${l.type})`;
  const out: { userId: string; email: string | null; name: string; lot: Lot }[] = [];
  for (const r of rows) if (inBand(r.band, l.base) && (await claim(q, r.userId, lotId, "saved"))) out.push({ userId: r.userId, email: r.email, name: r.name, lot: l });
  return out;
}

// ---------- winning ----------
/** The auctions you won and what you owe on each: the same figures the company sees on its settlements page. */
export async function myWins(uid: string): Promise<Win[]> {
  const q = await db();
  await settleEnded(q);
  return q<Win[]>`select s.lot_id, l.title as lot_title, s.amount, s.emd_paid, s.deposit_amount, s.balance_amount, s.deposit_due_at, s.balance_due_at, s.status
    from settlements s join lots l on l.id = s.lot_id where s.winner_id = ${uid} order by s.deposit_due_at desc`;
}

/** How a payment was made and its reference, as the company recorded it. */
export type Txn = { mode: string; ref: string };

// ---------- earnest money ----------
export async function payEmd(u: UserRec, lotId: number, utr: string, amount: number): Promise<string | null> {
  const [lot] = await summaries(u, lotId);
  if (!lot) return "Auction not found.";
  if (lotStatus(lot, Date.now()) === "ended") return "This auction has closed.";
  const q = await db();
  const [cur] = await q<{ state: string }[]>`select state from emd where user_id = ${u.id} and lot_id = ${lotId}`;
  if (cur?.state === "paid") return "Your earnest money for this auction is already confirmed.";
  if (!Number.isSafeInteger(amount) || amount < 1) return "Enter the amount you transferred, in whole rupees.";
  if (!/^[A-Za-z0-9]{12,30}$/.test(utr.trim())) return "Enter the 12 to 30 character UTR number from your bank transfer.";
  await q.begin(async (tx) => {
    await tx`insert into emd (user_id, lot_id, state) values (${u.id}, ${lotId}, 'pending') on conflict (user_id, lot_id) do update set state = 'pending' where emd.state <> 'paid'`;
    await tx`insert into payments (lot_id, bidder_id, amount, utr, at, status) values (${lotId}, ${u.id}, ${amount}, ${utr.trim()}, ${Date.now()}, 'pending')
      on conflict (bidder_id, lot_id) do update set utr = excluded.utr, at = excluded.at, amount = excluded.amount where payments.status <> 'verified'`;
  });
  return null;
}

export async function payments(): Promise<EmdPayment[]> {
  const q = await db();
  await settleEnded(q);
  return q<EmdPayment[]>`select p.id, p.lot_id, l.title as lot_title, p.bidder_id, u.name as bidder_name, p.amount, p.utr, p.at, p.status, p.refund, p.refund_ref, p.refunded_at, p.mode, p.refund_mode, l.emd as required
    from payments p join lots l on l.id = p.lot_id join users u on u.id = p.bidder_id order by p.at desc`;
}

/** A bidder's own EMD payments. Admin-side fields (other bidders) are not involved. */
export async function myPayments(uid: string): Promise<EmdPayment[]> {
  const q = await db();
  await settleEnded(q);
  return q<EmdPayment[]>`select p.id, p.lot_id, l.title as lot_title, p.bidder_id, u.name as bidder_name, p.amount, p.utr, p.at, p.status, p.refund, p.refund_ref, p.refunded_at, p.mode, p.refund_mode, l.emd as required
    from payments p join lots l on l.id = p.lot_id join users u on u.id = p.bidder_id where p.bidder_id = ${uid} order by p.at desc`;
}

export async function confirmEmd(id: string, txn: Txn, actor: string): Promise<boolean> {
  const q = await db();
  return q.begin(async (t) => {
    const tx = asSql(t);
    // The reference the bidder typed stays unless the company enters a different one (cash may have none).
    const [p] = await tx<{ lotId: number; bidderId: string; amount: number }[]>`update payments set status = 'verified', mode = ${txn.mode}, utr = case when ${txn.ref} = '' then utr else ${txn.ref} end
      where id = ${id} returning lot_id, bidder_id, amount`;
    if (!p) return false;
    await tx`insert into emd (user_id, lot_id, state) values (${p.bidderId}, ${p.lotId}, 'paid') on conflict (user_id, lot_id) do update set state = 'paid'`;
    await audit(tx, actor, "emd.confirm", id, { ...p, ...txn });
    return true;
  });
}

// ---------- after the auction closes ----------
/** The winner pays 25% of the price, EMD included, within 48 hours of the close, and the rest within 15 days of paying it. */
export const DEPOSIT_MS = 48 * 3_600_000, BALANCE_MS = 15 * 86_400_000;

/**
 * Make sure every closed auction has a settlement and its EMD payments are marked: the winner's is retained toward the price,
 * everyone else's is due back. Safe to call any time and from several places at once (every step is "only if not done yet").
 */
async function settleEnded(q: Sql) {
  const now = Date.now();
  await q`insert into settlements (lot_id, winner_id, amount, emd_paid, deposit_amount, balance_amount, deposit_due_at, created, status)
    select l.id, t.user_id, coalesce(t.amount, 0), coalesce(p.amount, 0),
      case when t.user_id is null then 0 else greatest((t.amount + 3) / 4 - coalesce(p.amount, 0), 0) end,
      case when t.user_id is null then 0 else t.amount - (t.amount + 3) / 4 end,
      l.ends_at + ${DEPOSIT_MS}::bigint, ${now}::bigint, case when t.user_id is null then 'no_sale' else 'awaiting_deposit' end
    from lots l
    left join lateral (select user_id, amount from bids where lot_id = l.id order by amount desc limit 1) t on true
    left join payments p on p.lot_id = l.id and p.bidder_id = t.user_id and p.status = 'verified'
    where l.ends_at <= ${now}::bigint and not l.draft
    on conflict (lot_id) do nothing`;
  await q`update payments p set refund = case when s.winner_id = p.bidder_id then 'retained' else 'due' end
    from settlements s where s.lot_id = p.lot_id and p.status = 'verified' and p.refund is null`;
}

export async function settlements(): Promise<Settlement[]> {
  const q = await db();
  await settleEnded(q);
  return q<Settlement[]>`select s.lot_id, l.title as lot_title, s.winner_id, w.name as winner_name, s.amount, s.emd_paid, s.deposit_amount, s.balance_amount,
      s.deposit_due_at, s.balance_due_at, s.status,
      s.deposit_mode, s.deposit_ref, s.deposit_at, s.balance_mode, s.balance_ref, s.balance_at
    from settlements s join lots l on l.id = s.lot_id left join users w on w.id = s.winner_id order by s.deposit_due_at desc`;
}

/** deposit: the winner paid their 25%. balance: the rest arrived. default: the winner did not pay, so their EMD is forfeited. */
export async function advanceSettlement(lotId: number, action: string, actor: string, txn?: Txn): Promise<"ok" | "missing" | "wrong-state"> {
  if (!validId(lotId) || !["deposit", "balance", "default"].includes(action)) return "missing";
  const q = await db();
  await settleEnded(q);
  return q.begin(async (t) => {
    const tx = asSql(t);
    const [s] = await tx<{ status: string; winnerId: string }[]>`select status, winner_id from settlements where lot_id = ${lotId} for update`;
    if (!s) return "missing";
    const next = action === "deposit" && s.status === "awaiting_deposit" ? "awaiting_balance"
      : action === "balance" && s.status === "awaiting_balance" ? "completed"
      : action === "default" && ["awaiting_deposit", "awaiting_balance"].includes(s.status) ? "defaulted" : null;
    if (!next) return "wrong-state";
    if (txn && action === "deposit") await tx`update settlements set deposit_mode = ${txn.mode}, deposit_ref = ${txn.ref}, deposit_at = ${Date.now()} where lot_id = ${lotId}`;
    if (txn && action === "balance") await tx`update settlements set balance_mode = ${txn.mode}, balance_ref = ${txn.ref}, balance_at = ${Date.now()} where lot_id = ${lotId}`;
    await tx`update settlements set status = ${next}, balance_due_at = case when ${next}::text = 'awaiting_balance' then ${Date.now() + BALANCE_MS}::bigint else balance_due_at end where lot_id = ${lotId}`;
    if (next === "defaulted") await tx`update payments set refund = 'forfeited' where lot_id = ${lotId} and bidder_id = ${s.winnerId} and refund = 'retained'`;
    await audit(tx, actor, `settlement.${action}`, String(lotId), { to: next, ...txn });
    return "ok";
  });
}

/** A losing bidder's EMD has been sent back; how, and the reference of the payment, are kept with the date. */
export async function markRefunded(paymentId: string, txn: Txn, actor: string): Promise<boolean> {
  const q = await db();
  return q.begin(async (t) => {
    const tx = asSql(t);
    const r = await tx`update payments set refund = 'refunded', refund_ref = ${txn.ref}, refund_mode = ${txn.mode}, refunded_at = ${Date.now()} where id = ${paymentId} and refund = 'due' returning 1`;
    if (r.length) await audit(tx, actor, "emd.refund", paymentId, { ...txn });
    return r.length > 0;
  });
}

// ---------- applications and people ----------
const CHECKS = ["Documents", "EMD"];

/** Public form. null on success, otherwise the message to show and the HTTP status. */
/** No ip: the company is adding the applicant itself, which is not rate limited. */
export async function applyToBid(f: { name: string; email: string; phone: string; city: string; address: string }, ip?: string): Promise<{ error: string; status: number } | null> {
  const q = await db(), key = `apply-ip:${ip}`, mobile = f.phone.replace(/\D/g, "").slice(-10); // "+91 98000 04410" and "9800004410" are one number
  const [dup] = await q`select 1 from applications where status = 'open' and (lower(email) = lower(${f.email}) or right(regexp_replace(phone, '\\D', '', 'g'), 10) = ${mobile})`;
  if (dup) return { error: "We already have an application with this email or phone number.", status: 409 };
  // One person, one bidder account: a second one could bid against the first to push the price up.
  const [known] = await q`select 1 from users where role = 'bidder' and (lower(email) = lower(${f.email}) or right(regexp_replace(phone, '\\D', '', 'g'), 10) = ${mobile})`;
  if (known) return { error: "A bidder account with this email or phone number already exists.", status: 409 };
  if (ip && (await throttled(q, key, 5))) return { error: "Too many applications from this connection. Try again in an hour.", status: 429 };
  if (ip) await strike(q, key, 3_600_000);
  await q`insert into applications (name, email, phone, city, address, submitted, checks)
    values (${f.name}, ${f.email}, ${f.phone}, ${f.city}, ${f.address}, ${Date.now()}, ${q.json(Object.fromEntries(CHECKS.map((c) => [c, "wait"])))})`;
  return null;
}

/** Public seller enquiry. null on success. Rate limited per connection, like applications. */
export async function addEnquiry(f: { name: string; company: string; email: string; phone: string; sellerType: string; property: string; city: string; expectedPrice: string; details: EnquiryDetails }, ip: string): Promise<{ error: string; status: number } | null> {
  const q = await db(), key = `enquiry-ip:${ip}`;
  if (await throttled(q, key, 5)) return { error: "Too many enquiries from this connection. Try again in an hour.", status: 429 };
  await strike(q, key, 3_600_000);
  const [dup] = await q`select 1 from enquiries where phone = ${f.phone} and seller_type = ${f.sellerType} and property = ${f.property} and lower(city) = lower(${f.city}) and submitted > ${Date.now() - 86_400_000}::bigint`;
  if (dup) return { error: "", status: 208 }; // already have it: the caller says thanks and sends no second email
  await q`insert into enquiries (name, company, email, phone, seller_type, property, city, expected_price, details, submitted)
    values (${f.name}, ${f.company}, ${f.email}, ${f.phone}, ${f.sellerType}, ${f.property}, ${f.city}, ${f.expectedPrice}, ${q.json(f.details as never)}, ${Date.now()})`;
  return null;
}

export async function enquiries(): Promise<Enquiry[]> {
  const q = await db();
  return q<Enquiry[]>`select id, name, company, email, phone, seller_type, property, city, expected_price, details, submitted, status from enquiries order by (status = 'new') desc, submitted desc`;
}

export async function setEnquiryStatus(id: number, status: string, actor: string): Promise<boolean> {
  if (!validId(id) || !["new", "contacted", "listed", "closed"].includes(status)) return false;
  const q = await db();
  const r = await q`update enquiries set status = ${status} where id = ${id} returning 1`;
  if (r.length) await audit(q, actor, "enquiry.status", String(id), { status });
  return r.length > 0;
}

export async function setCheck(id: string, check: string, value: "ok" | "wait" | "no", actor: string): Promise<boolean> {
  const q = await db();
  const r = await q`update applications set checks = jsonb_set(checks, array[${check}]::text[], to_jsonb(${value}::text))
    where id = ${id} and status = 'open' and jsonb_exists(checks, ${check}) returning 1`;
  if (r.length) await audit(q, actor, "application.check", id, { check, value });
  return r.length > 0;
}

export async function applications(): Promise<Application[]> {
  const q = await db();
  return q<Application[]>`select id, name, email, phone, city, address, submitted, checks, status from applications where status = 'open' order by submitted`;
}

const genPw = () => crypto.randomBytes(6).toString("base64url");

export async function decideApplication(id: string, approve: boolean, actor: string): Promise<{ username: string; password: string; email: string; name: string } | "blocked" | null> {
  const q = await db();
  return q.begin(async (t) => {
    const tx = asSql(t);
    const [a] = await tx<Application[]>`select * from applications where id = ${id} and status = 'open' for update`;
    if (!a) return null;
    if (!approve) { await tx`update applications set status = 'rejected' where id = ${id}`; await audit(tx, actor, "application.reject", id); return null; }
    if (!Object.values(a.checks).every((c) => c === "ok")) return "blocked" as const;
    const [{ n }] = await tx<{ n: number }[]>`select nextval('bidder_seq') as n`;
    const creds = { username: `bidder${n}`, password: genPw() };
    await tx`insert into users (id, name, username, password, role, verified_on, email, phone, city, address)
      values (${`B-${n}`}, ${a.name}, ${creds.username}, ${await hashPassword(creds.password)}, 'bidder', ${Date.now()}, ${a.email}, ${a.phone}, ${a.city}, ${a.address})`;
    await tx`update applications set status = 'approved' where id = ${id}`;
    await audit(tx, actor, "application.approve", id, { bidder: `B-${n}` });
    return { ...creds, email: a.email, name: a.name };
  });
}

export async function people(): Promise<Person[]> {
  const q = await db();
  return q<Person[]>`select id, name, username, active, verified_on, email, phone, city, address from users where role = 'bidder' order by id`;
}

export async function resetPassword(id: string, actor: string): Promise<{ username: string; password: string } | null> {
  const q = await db(), password = genPw();
  const [u] = await q<{ username: string }[]>`update users set password = ${await hashPassword(password)} where id = ${id} and role = 'bidder' returning username`;
  if (!u) return null;
  await q`delete from sessions where user_id = ${id}`;
  await audit(q, actor, "bidder.reset-password", id);
  return { username: u.username, password };
}

export async function setActive(id: string, active: boolean, actor: string): Promise<boolean> {
  const q = await db();
  const r = await q`update users set active = ${active} where id = ${id} and role = 'bidder' returning 1`;
  if (!r.length) return false;
  if (!active) await q`delete from sessions where user_id = ${id}`;
  await audit(q, actor, active ? "bidder.enable" : "bidder.disable", id);
  return true;
}

// ---------- listings (admin) ----------
export type LotInput = Pick<Lot, "title" | "type" | "city" | "state" | "locality" | "address" | "mapUrl" | "description" | "base" | "step" | "emd" | "start" | "end" | "extendMin" | "inspection" | "visibility" | "invited" | "media" | "draft" | "amenities"> & { shastra: string; age: string; availability: string; legal: string; area: number; art?: Lot["art"]; emds?: Record<string, number> };

/** EMD the company already received from invited bidders (bidder id -> rupees): logged as confirmed payments, so those bidders can bid at once. */
async function recordEmds(lotId: number, i: LotInput, actor: string) {
  const q = await db();
  for (const [uid, amount] of Object.entries(i.emds ?? {})) {
    if (!i.invited.includes(uid)) continue;
    await q.begin(async (t) => {
      const tx = asSql(t);
      const r = await tx`insert into payments (lot_id, bidder_id, amount, utr, at, status, mode)
        select ${lotId}, id, ${amount}, 'Recorded by company', ${Date.now()}, 'verified', 'other' from users where id = ${uid} and role = 'bidder' and active
        on conflict (bidder_id, lot_id) do nothing returning 1`;
      if (!r.length) return;
      await tx`insert into emd (user_id, lot_id, state) values (${uid}, ${lotId}, 'paid') on conflict (user_id, lot_id) do update set state = 'paid'`;
      await audit(tx, actor, "emd.record", `${lotId}:${uid}`, { amount });
    });
  }
}

const artFor = (t: string): Lot["art"] => (t === "Apartment" ? "tower" : t === "Plots" ? "plot" : "villa");

/** The details the form edits, written over the facts a lot already has (a blank clears that fact). */
function factsOf(i: LotInput, base: Record<string, string> = {}) {
  const f = { ...base }, set = (k: string, v: string) => { if (v) f[k] = v; else delete f[k]; };
  set("Shastra", i.shastra); set("Age", i.age); set("Availability", i.availability); set("Legal", i.legal);
  set("Area", i.area ? `${i.area.toLocaleString("en-IN")} sq ft` : "");
  return f;
}

async function lotById(id: number): Promise<Lot | undefined> {
  const q = await db();
  const [l] = await q<Lot[]>`select ${cols(q)} from lots l where l.id = ${id}`;
  return l;
}

/**
 * Every newly invited id must be an active bidder. Those already invited to `lotId` may stay even if since disabled:
 * once a listing has bids or payments its invite list is locked, so rejecting them would freeze the listing for good.
 */
export async function invitedProblem(ids: string[], lotId?: number): Promise<string | null> {
  if (!ids.length) return null;
  const q = await db();
  const [{ n }] = await q<{ n: number }[]>`select count(distinct x) as n from unnest(${q.array(ids)}::text[]) x
    where exists (select 1 from users where id = x and role = 'bidder' and active)
      or x = any(coalesce((select invited from lots where id = ${lotId && validId(lotId) ? lotId : null}::int), '{}'))`;
  return n === new Set(ids).size ? null : "Some of the chosen bidders were not found or are disabled.";
}

export async function createLot(i: LotInput, actor: string): Promise<Lot> {
  const q = await db();
  const [{ id }] = await q<{ id: number }[]>`insert into lots (title, type, city, state, locality, address, map_url, description, art, facts, amenities, media, base, step, emd, starts_at, ends_at, orig_end, extend_min, inspection, visibility, invited, draft)
    values (${i.title}, ${i.type}, ${i.city}, ${i.state}, ${i.locality}, ${i.address}, ${i.mapUrl}, ${i.description}, ${i.art ?? artFor(i.type)}, ${q.json(factsOf(i))}, ${q.json(i.amenities)}, ${q.json(i.media as never)}, ${i.base}, ${i.step}, ${i.emd},
      ${i.start}, ${i.end}, ${i.end}, ${i.extendMin}, ${i.inspection}, ${i.visibility}, ${q.array(i.invited)}, ${i.draft}) returning id`;
  await audit(q, actor, "lot.create", String(id), { title: i.title });
  await recordEmds(id, i, actor);
  return (await lotById(id))!;
}

/** One line in the audit log for a bulk upload: who, which file, how many drafts it made. */
export const auditImport = async (actor: string, file: string, made: number) => audit(await db(), actor, "lot.import", file.slice(0, 120), { drafts: made });

const sameSet = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();

/**
 * Once a listing has bids or payments, its price, step, EMD and visibility are what people agreed to and cannot change
 * ("locked"). The times can: freely until a bid is placed, then only the closing time, and only while the auction is still running.
 */
export async function updateLot(id: number, i: LotInput, actor: string): Promise<Lot | null | "locked" | "past"> {
  if (!validId(id)) return null;
  const q = await db(), cur = await lotById(id);
  if (!cur) return null;
  if (i.draft && !cur.draft) return "locked"; // a published listing cannot go back to a draft
  if (cur.draft && !i.draft && i.end <= Date.now()) return "past"; // it would close the moment it is published
  // A draft has no agreed terms yet, even if EMD was recorded against it.
  const [used] = cur.draft ? [] : await q`select 1 from bids where lot_id = ${id} union all select 1 from payments where lot_id = ${id} limit 1`;
  if (used && (i.base !== cur.base || i.step !== cur.step || i.emd !== cur.emd || i.visibility !== cur.visibility || !sameSet(i.invited, cur.invited))) return "locked";
  // The times stay editable. Once bids exist the opening time is fixed, and the close must still be ahead (a closed auction is settled).
  const [bid] = cur.draft ? [] : await q`select 1 from bids where lot_id = ${id} limit 1`;
  if (bid && (i.start !== cur.start || cur.end <= Date.now() || i.end <= Date.now())) return "locked";
  const n = used ? { ...i, base: cur.base, step: cur.step, emd: cur.emd, visibility: cur.visibility, invited: cur.invited } : i;
  await q`update lots set title = ${n.title}, type = ${n.type}, city = ${n.city}, state = ${n.state}, locality = ${n.locality}, address = ${n.address}, map_url = ${n.mapUrl}, description = ${n.description}, facts = ${q.json(factsOf(n, cur.facts))}, amenities = ${q.json(n.amenities)}, media = ${q.json(n.media as never)},
      base = ${n.base}, step = ${n.step}, emd = ${n.emd}, starts_at = ${n.start}, ends_at = ${n.end}, orig_end = ${n.end === cur.end ? cur.origEnd : n.end},
      extend_min = ${n.extendMin}, inspection = ${n.inspection}, visibility = ${n.visibility}, invited = ${q.array(n.invited)}, draft = ${n.draft}, announced = ${n.draft && cur.announced && n.visibility === "public"} where id = ${id}`;
  await q`delete from settlements where lot_id = ${id} and status = 'no_sale'`; // a lot nobody bid on may be rescheduled
  // Reopened (rescheduled, or published from a draft): EMD held for it is in play again, not yet due back or kept.
  // ponytail: an EMD already refunded stays "paid", so that bidder could bid on it again; ask them to pay again by hand.
  if (!n.draft && n.end > Date.now()) await q`update payments set refund = null where lot_id = ${id} and refund in ('due', 'retained')`;
  await audit(q, actor, "lot.update", String(id), { title: n.title });
  await recordEmds(id, n, actor);
  return (await lotById(id))!;
}

/**
 * Moves a listing between private draft (announced false) and "Yet to be scheduled" (announced true).
 * A closed listing nobody bid on can come back this way, with its old times cleared. One with bids is on record and stays closed.
 * Returns the reason as text when it is refused.
 */
export async function setAnnounced(id: number, announced: boolean, actor: string): Promise<Lot | null | string> {
  if (!validId(id)) return null;
  const q = await db(), cur = await lotById(id);
  if (!cur) return null;
  if (!cur.draft) {
    if (cur.end > Date.now()) return "Only a draft or a closed listing can be moved here.";
    const [bid] = await q`select 1 from bids where lot_id = ${id} limit 1`;
    if (bid) return "This auction closed with bids, so it stays on record and cannot be moved.";
  }
  if (announced) {
    if (cur.visibility !== "public") return "A private listing cannot be shown on the landing page.";
    const mp = mediaProblem(cur.media, minPhotos());
    if (mp) return mp;
  }
  await q`update lots set announced = ${announced}, draft = true,
    starts_at = case when draft then starts_at else 1 end, ends_at = case when draft then ends_at else 2 end, orig_end = case when draft then orig_end else 2 end where id = ${id}`;
  await q`delete from settlements where lot_id = ${id} and status = 'no_sale'`;
  await audit(q, actor, "lot.announce", String(id), { announced });
  return (await lotById(id))!;
}

/** A lot with bids or payments is part of the record and cannot be deleted. */
export async function deleteLot(id: number, actor: string): Promise<"ok" | "kept" | null> {
  if (!validId(id)) return null;
  const q = await db();
  try {
    const [used] = await q`select 1 from bids where lot_id = ${id} union all select 1 from payments where lot_id = ${id} limit 1`;
    if (used) return "kept";
    const r = await q`delete from lots where id = ${id} returning 1`;
    if (r.length) await audit(q, actor, "lot.delete", String(id));
    return r.length ? "ok" : null;
  } catch (e) {
    if ((e as { code?: string }).code === "23503") return "kept"; // a bid or payment arrived between the check and the delete
    throw e;
  }
}

/** Add the sample listings (no bids, no demo bidders), unless some are already there. Safe on a live database. */
export async function addDemoLots(actor: string): Promise<number> {
  const q = await db();
  return q.begin(async (t) => {
    const tx = asSql(t);
    await tx`select pg_advisory_xact_lock(361)`;
    const added = await insertDemoLots(tx, Date.now());
    await audit(tx, actor, "demo.add", "lots", { count: added.length });
    return added.length;
  });
}

/** Delete every demo listing with its bids, EMD and payments. Real listings are never touched. */
async function wipeDemoLots(tx: Sql): Promise<number> {
  const ids = tx`select id from lots where demo`;
  await tx`delete from bids where lot_id in (${ids})`;
  await tx`delete from emd where lot_id in (${ids})`;
  await tx`delete from payments where lot_id in (${ids})`;
  return (await tx`delete from lots where demo returning 1`).length;
}

/** "Hide" resets the samples: they go, with their bids and EMD. "Show" clears any left over (such as ones hidden by the old button) and adds fresh ones with new times. */
export async function hideDemoLots(hide: boolean, actor: string): Promise<number> {
  const q = await db();
  return q.begin(async (t) => {
    const tx = asSql(t);
    await tx`select pg_advisory_xact_lock(361)`;
    const gone = await wipeDemoLots(tx);
    if (hide) { if (gone) await audit(tx, actor, "demo.hide", "lots", { count: gone }); return gone; }
    const added = await insertDemoLots(tx, Date.now());
    await audit(tx, actor, "demo.show", "lots", { count: added.length });
    return added.length;
  });
}

/** Demo only: wipe and reseed. Returns false unless ALLOW_DEMO_RESET is on. */
export async function reset(): Promise<boolean> {
  if (!demoEnabled) return false;
  const q = await db();
  await q.begin((tx) => seedDemo(asSql(tx)));
  return true;
}
