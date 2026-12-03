// API integration tests. Run against a running app on a SCRATCH database started with ALLOW_DEMO_RESET=1:
//   BASE_URL=http://localhost:3300 node --test tests/api.test.mjs
// Every test file run wipes and reseeds the database.
import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3300";
const JSON_H = { "content-type": "application/json" };

class Client {
  sid = "";
  async req(method, path, body, raw) {
    const r = await fetch(BASE + "/api" + path, { method, headers: { ...JSON_H, ...(this.sid ? { cookie: `sid=${this.sid}` } : {}) }, body: method === "GET" || method === "HEAD" ? undefined : raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const m = r.headers.getSetCookie?.().join(";").match(/sid=([^;]*)/);
    if (m) this.sid = m[1]; // an empty value is the server clearing the cookie
    const text = await r.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: r.status, data };
  }
  get = (p) => this.req("GET", p);
  post = (p, b = {}) => this.req("POST", p, b);
  async login(username, password = "demo1234") { const r = await this.post("/login", { username, password }); assert.equal(r.status, 200, `login ${username}`); return r; }
}
const as = async (u) => { const c = new Client(); await c.login(u); return c; };
const reset = () => fetch(BASE + "/api/dev/reset", { method: "POST" }).then((r) => assert.equal(r.status, 200));
const hours = (h) => Date.now() + h * 3_600_000;
const lotBody = (o = {}) => ({ title: "Test lot", type: "Apartment", city: "Chennai", state: "Tamil Nadu", address: "12 Some Road, Chennai", base: 1_000_000, step: 10_000, start: Date.now() - 60_000, end: hours(2), ...o });
const CASH = { mode: "cash", ref: "" };
/** Bidder pays EMD and the admin confirms it. */
async function fund(bidder, admin, lotId, utr = "UTR" + Math.random().toString(36).slice(2, 12).padEnd(12, "0").toUpperCase()) {
  assert.equal((await bidder.post(`/lots/${lotId}/emd`, { amount: 100_000, utr })).status, 200);
  const p = (await admin.get("/admin/emd")).data.find((x) => x.utr === utr);
  assert.equal((await admin.post(`/admin/emd/${p.id}`, CASH)).status, 200);
}

test.before(reset);

test("authentication", async () => {
  const c = new Client();
  assert.equal((await c.get("/me")).status, 401, "no cookie");
  assert.equal((await c.get("/lots")).status, 401);
  assert.equal((await c.post("/login", { username: "bidder1024", password: "nope" })).status, 401);
  assert.equal((await c.post("/login", { username: "ghost", password: "demo1234" })).status, 401);
  assert.equal((await c.post("/login", {})).status, 401, "empty body");
  assert.equal((await c.req("POST", "/login", undefined, "{not json")).status, 401, "malformed JSON does not crash");
  const r = await c.post("/login", { username: " BIDDER1024 ", password: "demo1234" });
  assert.equal(r.status, 200, "username is trimmed and case-insensitive");
  assert.equal(r.data.user.password, undefined, "password never returned");
  assert.equal((await c.get("/me")).data.username, "bidder1024");
  await c.post("/logout");
  assert.equal((await c.get("/me")).status, 401, "session ends on logout");
  const forged = new Client(); forged.sid = "00000000-0000-0000-0000-000000000000";
  assert.equal((await forged.get("/me")).status, 401, "forged token");
});

test("role access", async () => {
  const bidder = await as("bidder1024"), admin = await as("admin");
  for (const [m, p] of [["GET", "/admin/emd"], ["GET", "/admin/people"], ["GET", "/admin/applications"], ["POST", "/admin/lots"], ["DELETE", "/admin/lots/101"], ["PUT", "/admin/lots/101"], ["POST", "/admin/emd/p1"], ["POST", "/admin/people/B-1031/reset"]])
    assert.equal((await bidder.req(m, p, {})).status, 403, `bidder blocked from ${m} ${p}`);
  const anon = new Client();
  assert.equal((await anon.get("/admin/emd")).status, 401);
  for (const p of ["/lots/101/bid", "/lots/101/watch", "/lots/101/emd"]) assert.equal((await admin.post(p, { amount: 1, utr: "x" })).status, 403, `admin blocked from ${p}`);
});

test("lot visibility and privacy", async () => {
  const me = await as("bidder1024"), other = await as("bidder1031"), admin = await as("admin");
  const ids = (r) => r.data.map((l) => l.id);
  assert.ok(ids(await me.get("/lots")).includes(107), "invited bidder sees private lot");
  assert.ok(!ids(await other.get("/lots")).includes(107), "uninvited bidder does not");
  assert.ok(ids(await admin.get("/lots")).includes(107), "admin sees all");
  assert.equal((await other.get("/lots/107")).status, 404);
  assert.equal((await other.post("/lots/107/watch")).data.watching, false, "cannot watch a hidden lot");
  assert.equal((await other.post("/lots/107/emd", { amount: 100_000, utr: "ABCDEFGH12345" })).status, 400, "cannot pay EMD for a hidden lot");
  assert.equal((await other.post("/lots/107/bid", { amount: 99_000_000 })).status, 404, "cannot bid on a hidden lot");
  assert.equal((await other.get("/lots/107/stream")).status, 404, "cannot stream a hidden lot");
  assert.deepEqual((await me.get("/lots/107")).data.invited, [], "bidders never see the invite list");
  assert.ok((await admin.get("/lots/107")).data.invited.length > 0, "admin does");
  assert.equal((await me.get("/lots/abc")).status, 404, "non-numeric id");
  assert.equal((await me.get("/lots/999999")).status, 404);
  assert.equal((await me.get("/lots/1;drop table lots")).status, 404, "injection-shaped id");
});

test("bidding rules", async () => {
  const admin = await as("admin"), a = await as("bidder1031"), b = await as("bidder1052");
  const lot = (await admin.post("/admin/lots", lotBody())).data, id = lot.id;
  assert.equal(lot.emd, 100_000, "EMD is 10% of the starting price");
  assert.equal((await a.post(`/lots/${id}/bid`, { amount: 1_000_000 })).status, 403, "no bid without confirmed EMD");
  assert.equal((await a.post(`/lots/${id}/emd`, { amount: 100_000, utr: "short" })).status, 400, "UTR format");
  await a.post(`/lots/${id}/emd`, { amount: 100_000, utr: "PENDING1234567" });
  assert.equal((await a.get(`/lots/${id}`)).data.emdState, "pending");
  assert.equal((await a.post(`/lots/${id}/bid`, { amount: 1_000_000 })).status, 403, "pending EMD is not enough");
  await fund(a, admin, id); await fund(b, admin, id);
  assert.equal((await a.get(`/lots/${id}`)).data.emdState, "paid");
  const bid = (c, amount) => c.post(`/lots/${id}/bid`, { amount });
  assert.equal((await bid(a, 999_999)).status, 409, "below base");
  assert.equal((await bid(a, 1_005_000)).status, 400, "not a multiple of the step");
  assert.equal((await bid(a, 1_000_000.5)).status, 400, "fractional rupees");
  assert.equal((await bid(a, "abc")).status, 400, "NaN");
  assert.equal((await bid(a, -5)).status, 409, "negative is rejected");
  assert.equal((await bid(a, 1e30)).status, 400, "huge number");
  assert.equal((await bid(a, 1_000_000)).status, 200, "opening bid at base");
  assert.equal((await bid(a, 1_010_000)).status, 409, "cannot outbid yourself");
  const low = await bid(b, 1_000_000);
  assert.equal(low.status, 409); assert.equal(low.data.min, 1_010_000, "tells the bidder the minimum");
  assert.equal((await bid(b, 1_030_000)).status, 200, "jump bids in step multiples are allowed");
  const d = (await a.get(`/lots/${id}`)).data;
  assert.equal(d.highest, 1_030_000); assert.equal(d.leaderName, null, "other bidders are not named"); assert.equal(d.bidCount, 2); assert.equal(d.participants, 2); assert.equal(d.myBid, 1_000_000);
});

test("EMD cannot be downgraded or double-confirmed", async () => {
  const admin = await as("admin"), a = await as("bidder1031");
  const id = (await admin.post("/admin/lots", lotBody())).data.id;
  await fund(a, admin, id);
  const again = await a.post(`/lots/${id}/emd`, { amount: 100_000, utr: "SECONDUTR12345" });
  assert.equal(again.status, 400, "already confirmed");
  assert.equal((await a.get(`/lots/${id}`)).data.emdState, "paid", "state stays paid");
  assert.equal((await admin.post("/admin/emd/nope", CASH)).status, 404);
  const closed = (await admin.post("/admin/lots", lotBody({ start: Date.now() - 7_200_000, end: Date.now() - 3_600_000 }))).data.id;
  assert.equal((await a.post(`/lots/${closed}/emd`, { amount: 100_000, utr: "CLOSEDUTR12345" })).status, 400, "no EMD for a closed auction");
});

test("timing: not open, closed, auto-extension", async () => {
  const admin = await as("admin"), a = await as("bidder1031"), b = await as("bidder1052");
  const soon = (await admin.post("/admin/lots", lotBody({ start: hours(1), end: hours(2) }))).data.id;
  await fund(a, admin, soon);
  assert.equal((await a.post(`/lots/${soon}/bid`, { amount: 1_000_000 })).status, 400, "before opening");
  const over = (await admin.post("/admin/lots", lotBody({ start: Date.now() - 7_200_000, end: Date.now() - 1000 }))).data.id;
  assert.equal((await a.post(`/lots/${over}/bid`, { amount: 1_000_000 })).status, 403, "closed lot (no EMD possible)");
  const closing = (await admin.post("/admin/lots", lotBody({ end: Date.now() + 60_000, extendMin: 5 }))).data;
  await fund(a, admin, closing.id); await fund(b, admin, closing.id);
  await a.post(`/lots/${closing.id}/bid`, { amount: 1_000_000 });
  const d = (await b.get(`/lots/${closing.id}`)).data;
  assert.ok(d.end > closing.end + 200_000, "a bid in the last minutes pushes the close out ~5 min");
  assert.equal(d.origEnd, closing.end, "original end is kept");
  assert.ok((await admin.get(`/lots/${closing.id}`)).data.bids[0].extended, "bid is flagged as extending");
  const noExt = (await admin.post("/admin/lots", lotBody({ end: Date.now() + 60_000, extendMin: 0 }))).data;
  await fund(a, admin, noExt.id); await a.post(`/lots/${noExt.id}/bid`, { amount: 1_000_000 });
  assert.equal((await a.get(`/lots/${noExt.id}`)).data.end, noExt.end, "extendMin 0 disables extension");
});

test("concurrency: simultaneous bids", async () => {
  const admin = await as("admin"), names = ["bidder1031", "bidder1052", "bidder1013", "bidder1046", "bidder1019", "bidder1060"];
  const cs = await Promise.all(names.map(as));
  const id = (await admin.post("/admin/lots", lotBody())).data.id;
  for (const c of cs) await fund(c, admin, id);
  const same = await Promise.all(cs.map((c) => c.post(`/lots/${id}/bid`, { amount: 1_000_000 })));
  assert.equal(same.filter((r) => r.status === 200).length, 1, "exactly one winner for an identical amount");
  assert.ok(same.every((r) => [200, 409].includes(r.status)), "losers get a clean 409");
  const d = (await admin.get(`/lots/${id}`)).data;
  assert.equal(d.bidCount, 1);
  // a burst of escalating bids from different bidders: amounts must be strictly increasing in the stored order
  for (let round = 0; round < 3; round++) {
    const top = (await admin.get(`/lots/${id}`)).data;
    const next = top.highest + 10_000;
    await Promise.all(cs.filter((c) => c !== cs[0]).map((c) => c.post(`/lots/${id}/bid`, { amount: next })));
  }
  const all = (await admin.get(`/lots/${id}`)).data.bids.map((b) => b.amount);
  assert.deepEqual(all, [...all].sort((x, y) => y - x), "history is in price order");
  assert.equal(new Set(all).size, all.length, "no duplicate amounts");
  for (let i = 1; i < all.length; i++) assert.ok(all[i - 1] - all[i] >= 10_000, "every bid beat the previous by at least one step");
});

test("applications and bidder accounts", async () => {
  const admin = await as("admin"), anon = new Client();
  const bad = await anon.post("/applications", { name: "", phone: "123", email: "x" });
  assert.equal(bad.status, 400); assert.ok(bad.data.fieldErrors.name && bad.data.fieldErrors.phone && bad.data.fieldErrors.email);
  assert.equal((await anon.post("/applications", { name: "Test Person", phone: "9876543210", email: "t@example.in", city: "Pune" })).status, 200);
  const apps = (await admin.get("/admin/applications")).data, app = apps.find((a) => a.name === "Test Person");
  assert.ok(app, "application appears for the admin");
  assert.equal((await admin.post(`/admin/applications/${app.id}`, { approve: true })).status, 409, "cannot approve with checks pending");
  assert.equal((await admin.req("PATCH", `/admin/applications/${app.id}`, { check: "Nope", value: "ok" })).status, 404, "unknown check");
  assert.equal((await admin.req("PATCH", `/admin/applications/${app.id}`, { check: "PAN", value: "maybe" })).status, 400);
  for (const k of Object.keys(app.checks)) assert.equal((await admin.req("PATCH", `/admin/applications/${app.id}`, { check: k, value: "ok" })).status, 200);
  const creds = (await admin.post(`/admin/applications/${app.id}`, { approve: true })).data;
  assert.ok(creds.username && creds.password);
  assert.equal((await admin.post(`/admin/applications/${app.id}`, { approve: true })).status, 200, "second approve is a harmless no-op");
  const people = (await admin.get("/admin/people")).data;
  assert.equal(people.filter((p) => p.username === creds.username).length, 1, "approved exactly once");
  const nb = new Client(); await nb.login(creds.username, creds.password);
  assert.equal((await nb.get("/me")).data.name, "Test Person");
  await anon.post("/applications", { name: "Rej Ected", phone: "9876543211", email: "r@example.in" });
  const reject = (await admin.get("/admin/applications")).data.find((a) => a.name === "Rej Ected");
  await admin.post(`/admin/applications/${reject.id}`, { approve: false });
  assert.ok(!(await admin.get("/admin/applications")).data.some((a) => a.id === reject.id), "rejected leaves the queue");
});

test("account controls: password, disable, reset", async () => {
  const admin = await as("admin"), c1 = await as("bidder1038"), c2 = await as("bidder1038");
  assert.equal((await c1.post("/me/password", { current: "wrong", next: "Newpass123" })).status, 400);
  assert.equal((await c1.post("/me/password", { current: "demo1234", next: "demo1234" })).status, 400, "must differ");
  assert.equal((await c1.post("/me/password", { current: "demo1234", next: "x" })).status, 400, "password rule");
  assert.equal((await c1.post("/me/password", { current: "demo1234", next: "Newpass123" })).status, 200);
  assert.equal((await c1.get("/me")).status, 200, "this device stays signed in");
  assert.equal((await c2.get("/me")).status, 401, "other devices are signed out");
  assert.equal((await new Client().post("/login", { username: "bidder1038", password: "demo1234" })).status, 401, "old password dead");
  const c3 = await as("bidder1019");
  assert.equal((await admin.post("/admin/people/B-1019/active", { active: false })).status, 200);
  assert.equal((await c3.get("/me")).status, 401, "disabling signs the user out at once");
  assert.equal((await new Client().post("/login", { username: "bidder1019", password: "demo1234" })).status, 401, "disabled cannot log in");
  await admin.post("/admin/people/B-1019/active", { active: true });
  const r = await admin.post("/admin/people/B-1019/reset");
  assert.ok(r.data.password); await new Client().login("bidder1019", r.data.password);
  assert.equal((await admin.post("/admin/people/A-1/reset")).status, 404, "cannot reset the admin through the bidder route");
  assert.equal((await admin.post("/admin/people/B-1019/bogus")).status, 404);
});

test("admin listings: validation and the record", async () => {
  const admin = await as("admin");
  const bad = await admin.post("/admin/lots", { title: "x" });
  assert.equal(bad.status, 400); assert.ok(bad.data.fieldErrors.title);
  assert.equal((await admin.post("/admin/lots", lotBody({ end: Date.now() - 1e7, start: Date.now() }))).data.fieldErrors.end.length > 0, true, "end before start");
  assert.equal((await admin.post("/admin/lots", lotBody({ visibility: "private", invited: [] }))).status, 400, "private needs invitees");
  assert.equal((await admin.post("/admin/lots", lotBody({ type: "Castle" }))).status, 400, "unknown type");
  assert.equal((await admin.post("/admin/lots", lotBody({ title: "'); drop table lots;--" }))).status, 200, "SQL metacharacters are stored as text");
  assert.ok((await admin.get("/lots")).data.some((l) => l.title === "'); drop table lots;--"), "and tables are intact");
  const id = (await admin.post("/admin/lots", lotBody())).data.id;
  const up = await admin.req("PUT", `/admin/lots/${id}`, lotBody({ title: "Renamed", base: 2_000_000 }));
  assert.equal(up.data.title, "Renamed"); assert.equal(up.data.emd, 200_000, "EMD follows the new base price");
  assert.equal((await admin.req("PUT", "/admin/lots/999999", lotBody())).status, 404);
  assert.equal((await admin.req("DELETE", `/admin/lots/${id}`)).status, 200, "an empty listing can be deleted");
  assert.equal((await admin.req("DELETE", `/admin/lots/${id}`)).status, 404);
  assert.equal((await admin.req("DELETE", "/admin/lots/101")).status, 409, "a listing with bids cannot");
});

test("profile photo", async () => {
  const c = await as("bidder1024");
  assert.equal((await c.post("/me/avatar", { image: "javascript:alert(1)" })).status, 400);
  assert.equal((await c.post("/me/avatar", { image: "data:image/svg+xml;base64,PHN2Zz4=" })).status, 400, "SVG rejected");
  assert.equal((await c.post("/me/avatar", { image: "data:image/png;base64," + "A".repeat(200_000) })).status, 400, "too large");
  assert.equal((await c.post("/me/avatar", { image: "data:image/png;base64,iVBORw0KGgo=" })).status, 200);
  assert.match((await c.get("/me")).data.avatar, /^data:image\/png/);
  assert.equal((await c.req("DELETE", "/me/avatar")).status, 200);
  assert.equal((await c.get("/me")).data.avatar, undefined);
});

test("watchlist and live stream", async () => {
  const c = await as("bidder1031");
  assert.equal((await c.post("/lots/103/watch")).data.watching, true);
  assert.equal((await c.get("/lots/103")).data.watching, true);
  assert.equal((await c.post("/lots/103/watch")).data.watching, false, "toggle off");
  const ac = new AbortController();
  const r = await fetch(`${BASE}/api/lots/103/stream`, { headers: { cookie: `sid=${c.sid}` }, signal: ac.signal });
  assert.equal(r.headers.get("content-type"), "text/event-stream");
  const first = new TextDecoder().decode((await r.body.getReader().read()).value);
  assert.match(first, /^data: \{/); assert.equal(JSON.parse(first.slice(6)).id, 103);
  ac.abort();
  assert.equal((await fetch(`${BASE}/api/lots/103/stream`)).status, 401, "stream needs a session");
});

test("stream pushes a rival's bid and ends on sign-out", async () => {
  const admin = await as("admin"), a = await as("bidder1031"), b = await as("bidder1052");
  const id = (await admin.post("/admin/lots", lotBody())).data.id;
  await fund(a, admin, id); await fund(b, admin, id);
  const watcher = await as("bidder1013");
  const ac = new AbortController();
  const res = await fetch(`${BASE}/api/lots/${id}/stream`, { headers: { cookie: `sid=${watcher.sid}` }, signal: ac.signal });
  const reader = res.body.getReader(), dec = new TextDecoder();
  await reader.read(); // first snapshot
  await a.post(`/lots/${id}/bid`, { amount: 1_000_000 });
  let got = null; const t0 = Date.now();
  while (!got && Date.now() - t0 < 8000) { const { value, done } = await reader.read(); if (done) break; const m = dec.decode(value).match(/data: (\{.*\})/); if (m && JSON.parse(m[1]).highest === 1_000_000) got = JSON.parse(m[1]); }
  assert.ok(got, "snapshot with the new bid arrives within 8s"); assert.ok(got.online >= 1, "watcher counted as online");
  await watcher.post("/logout");
  let ended = false; const t1 = Date.now();
  while (Date.now() - t1 < 8000) { const { done } = await reader.read(); if (done) { ended = true; break; } }
  assert.ok(ended, "stream closes after the user signs out");
  ac.abort();
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("login lockout after repeated wrong passwords", async () => {
  const c = new Client();
  for (let i = 0; i < 5; i++) assert.equal((await c.post("/login", { username: "bidder1007", password: "wrong" + i })).status, 401);
  const locked = await c.post("/login", { username: "bidder1007", password: "demo1234" });
  assert.equal(locked.status, 429, "even the right password is refused while locked");
  assert.equal((await new Client().post("/login", { username: "bidder1013", password: "demo1234" })).status, 200, "other users are unaffected");
});

test("listing is locked once bidding or payments exist", async () => {
  const admin = await as("admin"), a = await as("bidder1031");
  const lot = (await admin.post("/admin/lots", lotBody({ visibility: "private", invited: ["B-1031"] }))).data, id = lot.id;
  const put = (o) => admin.req("PUT", `/admin/lots/${id}`, lotBody({ start: lot.start, end: lot.end, visibility: "private", invited: ["B-1031"], ...o }));
  assert.equal((await put({ base: 2_000_000 })).status, 200, "free to change before anything happens");
  await fund(a, admin, id);
  assert.equal((await put({ base: 2_000_000 })).status, 200, "same values are fine");
  assert.equal((await put({ base: 3_000_000 })).status, 409, "price locked once a payment exists");
  assert.equal((await put({ base: 2_000_000, step: 5000 })).status, 409, "step locked");
  assert.equal((await put({ base: 2_000_000, start: Date.now() + 5e6, end: Date.now() + 9e6 })).status, 200, "times stay editable until a bid exists");
  assert.equal((await put({ base: 2_000_000, extendMin: 0 })).status, 200, "extension setting stays editable");
  assert.equal((await put({ base: 2_000_000, visibility: "public", invited: [] })).status, 409, "visibility locked");
  assert.equal((await put({ base: 2_000_000, invited: ["B-1031", "B-1052"] })).status, 409, "invite list locked");
  const ok = await put({ base: 2_000_000, title: "New title", description: "Fresh text" });
  assert.equal(ok.status, 200); assert.equal(ok.data.title, "New title"); assert.equal(ok.data.base, 2_000_000);
  assert.equal(ok.data.emd, 200_000, "EMD unchanged");
});

test("invite list must be real, active bidders", async () => {
  const admin = await as("admin");
  const mk = (invited) => admin.post("/admin/lots", lotBody({ visibility: "private", invited }));
  assert.equal((await mk(["B-9999"])).status, 400, "unknown id");
  assert.equal((await mk(["A-1"])).status, 400, "an admin is not a bidder");
  assert.equal((await mk(["B-1031", "B-1031"])).status, 200, "duplicates collapse");
  assert.equal((await mk(["B-1031"])).data.invited[0], "B-1031");
});

test("bidders see only district and state, never the address", async () => {
  const admin = await as("admin"), a = await as("bidder1031");
  const id = (await admin.post("/admin/lots", lotBody({ locality: "Adyar", address: "12 Secret Street, Adyar" }))).data.id;
  for (const r of [(await a.get(`/lots/${id}`)).data, (await a.get("/lots")).data.find((l) => l.id === id)]) {
    assert.equal(r.address, ""); assert.equal(r.locality, ""); assert.equal(r.city, "Chennai"); assert.equal(r.state, "Tamil Nadu");
  }
  assert.equal((await admin.get(`/lots/${id}`)).data.address, "12 Secret Street, Adyar", "admin still sees it");
  await fund(a, admin, id); await a.post(`/lots/${id}/bid`, { amount: 1_000_000 });
  const mine = (await a.get(`/lots/${id}`)).data.bids;
  assert.equal(mine.length, 1); assert.equal(mine[0].byName, "bidder1031", "bid history shows usernames, not names"); assert.equal(mine[0].by, "B-1031");
  assert.equal((await a.get(`/lots/${id}`)).data.leaderId, "B-1031", "a bidder sees themselves as leader");
  const other = await as("bidder1052");
  const seen = (await other.get(`/lots/${id}`)).data;
  assert.equal(seen.leaderId, null); assert.equal(seen.leaderName, null); assert.ok(!JSON.stringify(seen).includes("Arjun"), "no other bidder's name anywhere");
  assert.ok(!JSON.stringify((await other.get("/lots")).data.find((l) => l.id === id)).includes("B-1031"));
  assert.deepEqual(seen.bids.map((b) => [b.by, b.byName]), [["", "bidder1031"]], "another bidder sees the username only, no id");
  assert.equal((await admin.get(`/lots/${id}`)).data.bids.length, 1, "admin does");
});

test("a bidder sees only their own EMD payments", async () => {
  const admin = await as("admin"), a = await as("bidder1031"), b = await as("bidder1052");
  const id = (await admin.post("/admin/lots", lotBody())).data.id;
  await a.post(`/lots/${id}/emd`, { amount: 100_000, utr: "MINEONLY1234567" });
  const mine = (await a.get("/me/emd")).data;
  assert.ok(mine.length >= 1 && mine.every((p) => p.bidderId === "B-1031"));
  assert.equal(mine.find((p) => p.utr === "MINEONLY1234567").status, "pending");
  assert.ok(!(await b.get("/me/emd")).data.some((p) => p.utr === "MINEONLY1234567"), "other bidders cannot see it");
  assert.equal((await admin.get("/me/emd")).status, 403);
  assert.equal((await new Client().get("/me/emd")).status, 401);
});

test("full property details are for the admin only", async () => {
  const admin = await as("admin"), a = await as("bidder1031");
  const [adm, bid] = [(await admin.get("/lots/102")).data, (await a.get("/lots/102")).data];
  assert.ok(adm.description && Object.keys(adm.facts).length && adm.amenities.length && adm.inspection, "admin sees everything");
  assert.equal(bid.description, ""); assert.deepEqual(bid.facts, {}); assert.deepEqual(bid.amenities, []); assert.equal(bid.inspection, "");
  assert.equal(bid.title.length > 0 && bid.base > 0 && bid.end > 0, true, "price, times and title remain");
});

test("bid ceiling stops typing slips", async () => {
  const admin = await as("admin"), a = await as("bidder1031");
  const id = (await admin.post("/admin/lots", lotBody())).data.id;
  await fund(a, admin, id);
  const r = await a.post(`/lots/${id}/bid`, { amount: 11_000_000 });
  assert.equal(r.status, 400); assert.match(r.data.error, /more than 10 times/);
  assert.equal((await a.post(`/lots/${id}/bid`, { amount: 1_000_000 })).status, 200, "a normal bid is fine");
});

test("views count bidders' visits only", async () => {
  const admin = await as("admin"), a = await as("bidder1031");
  const before = (await admin.get("/lots/103")).data.views;
  await a.get("/lots/103"); await a.get("/lots/103"); await admin.get("/lots/103");
  assert.equal((await admin.get("/lots/103")).data.views, before + 2);
});

test("after the close: settlement, refunds, forfeiture, no-sale", async () => {
  const admin = await as("admin"), a = await as("bidder1031"), b = await as("bidder1052");
  const mk = async () => (await admin.post("/admin/lots", lotBody({ end: Date.now() + 14_000, extendMin: 0 }))).data.id;
  const [sold, defaulted, unsold] = [await mk(), await mk(), await mk()], closes = Date.now() + 14_000;
  for (const id of [sold, defaulted]) { await fund(a, admin, id); await fund(b, admin, id); }
  await fund(a, admin, unsold);
  for (const id of [sold, defaulted]) { await a.post(`/lots/${id}/bid`, { amount: 1_000_000 }); await b.post(`/lots/${id}/bid`, { amount: 1_020_000 }); }
  assert.equal((await admin.get("/admin/settlements")).data.some((s) => s.lotId === sold), false, "nothing to settle while open");
  await sleep(Math.max(0, closes - Date.now()) + 1000);
  const all = (await admin.get("/admin/settlements")).data, s = all.find((x) => x.lotId === sold);
  assert.equal(s.status, "awaiting_deposit"); assert.equal(s.winnerName, "Rahul Nair"); assert.equal(s.amount, 1_020_000);
  assert.equal(s.emdPaid, 100_000); assert.equal(s.depositAmount, 155_000, "25% of the price (255,000) less the EMD already paid");
  assert.equal(s.balanceAmount, 765_000); assert.equal(s.balanceDueAt, null);
  const pay = (await admin.get("/admin/emd")).data;
  const of = (lot, who) => pay.find((p) => p.lotId === lot && p.bidderId === who);
  assert.equal(of(sold, "B-1052").refund, "retained", "winner's EMD counts toward the price");
  assert.equal(of(sold, "B-1031").refund, "due", "loser's EMD is due back");
  assert.equal(all.find((x) => x.lotId === unsold).status, "no_sale"); assert.equal(of(unsold, "B-1031").refund, "due");
  assert.equal(all.find((x) => x.lotId === unsold).winnerId, null);
  // steps must happen in order
  assert.equal((await admin.post(`/admin/settlements/${sold}/balance`, CASH)).status, 409, "balance before deposit");
  assert.equal((await admin.post(`/admin/settlements/${sold}/deposit`, CASH)).status, 200);
  assert.equal((await admin.post(`/admin/settlements/${sold}/deposit`, CASH)).status, 409, "deposit twice");
  const mid = (await admin.get("/admin/settlements")).data.find((x) => x.lotId === sold);
  assert.equal(mid.status, "awaiting_balance"); assert.ok(mid.balanceDueAt > Date.now() + 14 * 86_400_000, "15 days to pay the balance");
  assert.equal((await admin.post(`/admin/settlements/${sold}/balance`, CASH)).status, 200);
  assert.equal((await admin.get("/admin/settlements")).data.find((x) => x.lotId === sold).status, "completed");
  assert.equal((await admin.post(`/admin/settlements/${sold}/default`)).status, 409, "cannot default a completed sale");
  assert.equal((await admin.post(`/admin/settlements/${sold}/bogus`)).status, 404);
  assert.equal((await admin.post("/admin/settlements/999999/deposit", CASH)).status, 404);
  // refund
  const loser = of(sold, "B-1031");
  assert.equal((await admin.post(`/admin/emd/${loser.id}/refund`, CASH)).status, 200);
  assert.equal((await admin.post(`/admin/emd/${loser.id}/refund`, CASH)).status, 404, "refunded once only");
  assert.equal((await admin.post(`/admin/emd/${of(sold, "B-1052").id}/refund`, CASH)).status, 404, "the winner's EMD is never refunded");
  assert.equal((await admin.get("/admin/emd")).data.find((p) => p.id === loser.id).refund, "refunded");
  // winner defaults
  assert.equal((await admin.post(`/admin/settlements/${defaulted}/default`)).status, 200);
  const after = (await admin.get("/admin/emd")).data;
  assert.equal(after.find((p) => p.lotId === defaulted && p.bidderId === "B-1052").refund, "forfeited", "defaulting winner loses the EMD");
  assert.equal(after.find((p) => p.lotId === defaulted && p.bidderId === "B-1031").refund, "due", "the other bidder still gets theirs back");
  // access
  assert.equal((await a.get("/admin/settlements")).status, 403); assert.equal((await a.post(`/admin/emd/${loser.id}/refund`, CASH)).status, 403);
  // a closed no-sale lot with a payment cannot be deleted; settled lots keep their record
  assert.equal((await admin.req("DELETE", `/admin/lots/${unsold}`)).status, 409);
});

test("audit trail records admin actions", async () => {
  const admin = await as("admin"), a = await as("bidder1031");
  assert.equal((await a.get("/admin/audit")).status, 403);
  const rows = (await admin.get("/admin/audit")).data, actions = new Set(rows.map((r) => r.action));
  for (const x of ["lot.create", "lot.update", "emd.confirm", "emd.refund", "settlement.deposit", "settlement.default", "application.approve", "bidder.disable", "bidder.reset-password"])
    assert.ok(actions.has(x), `audit has ${x}`);
  assert.ok(rows.every((r) => r.actor === "A-1" && r.at > 0));
  assert.ok(rows[0].id > rows[rows.length - 1].id, "newest first");
});

test("application form: duplicates and spam limit", async () => {
  const anon = new Client(), admin = await as("admin");
  const mk = (n) => anon.post("/applications", { name: "Spam " + n, phone: "90000000" + String(10 + n), email: `spam${n}@example.in` });
  const results = [];
  for (let n = 0; n < 6; n++) results.push((await mk(n)).status);
  assert.ok(results.includes(429), `limit reached: ${results}`);
  assert.ok((await admin.get("/admin/applications")).data.filter((x) => x.name.startsWith("Spam")).length <= 5, "no more than 5 get through");
  assert.equal((await mk(0)).status, 409, "same email and phone as an open application");
  const open = (await admin.get("/admin/applications")).data.find((x) => x.name.startsWith("Spam"));
  const again = await admin.post("/admin/applications", { name: "Same Email", phone: "9111111111", email: open.email });
  assert.equal(again.status, 409, "same email as an open application");
});

test("demo reset is a wipe", async () => {
  const admin = await as("admin");
  await admin.post("/admin/lots", lotBody({ title: "Temp" }));
  await reset();
  assert.ok(!(await (await as("admin")).get("/lots")).data.some((l) => l.title === "Temp"));
  assert.equal((await admin.get("/me")).status, 401, "sessions are cleared");
});

test("seller enquiry keeps valid details and drops the rest", async () => {
  const admin = await as("admin"), c = new Client();
  const base = { name: "Test Seller", phone: "9876543210", email: "seller@example.in", sellerType: "owner", property: "3 BHK Apartment", city: "Chennai", expectedPrice: "₹75 lakh" };
  const r = await c.post("/enquiries", { ...base, details: { type: "Plots", area: "2400", features: ["Agri land", "Gym / sports hall"], legal: "Non-Agricultural (NA) Conversion Order", shastra: "Vastu" } });
  assert.equal(r.status, 200);
  const e = (await admin.get("/admin/enquiries")).data.find((x) => x.email === "seller@example.in");
  assert.deepEqual(e.details.features, ["Agri land"], "feature from another type dropped");
  assert.equal(e.details.legal, "", "NA order is not offered with Agri land");
  assert.equal(e.details.shastra, "Vastu"); assert.equal(e.details.area, "2400");
  assert.equal((await c.post("/enquiries", { ...base, email: "bad.details@example.in", details: { type: "Castle" } })).status, 200, "bad details are ignored, not fatal");
  assert.deepEqual((await admin.get("/admin/enquiries")).data.find((x) => x.email === "bad.details@example.in").details, {});
});

test("lot facts and amenities are saved and filtered by type", async () => {
  const admin = await as("admin");
  const lot = (await admin.post("/admin/lots", lotBody({ type: "Apartment", shastra: "Vastu", age: "New", availability: "Ready-to-move in", legal: "RERA Approval", area: 1450, amenities: ["Swimming pool", "Garden", "Gym / sports hall"] }))).data;
  assert.deepEqual(lot.amenities.sort(), ["Gym / sports hall", "Swimming pool"], "Garden is a bungalow feature");
  assert.equal(lot.facts.Shastra, "Vastu"); assert.equal(lot.facts.Area, "1,450 sq ft");
  assert.equal((await admin.post("/admin/lots", lotBody({ type: "Plots", legal: "RERA Approval" }))).data.facts.Legal ?? "", "", "RERA does not apply to plots");
});

test("enquiry needs a name and mobile, email is optional", async () => {
  const c = new Client(), base = { name: "No Email", phone: "9876543211", sellerType: "owner", property: "Plots", city: "Salem" };
  assert.equal((await c.post("/enquiries", base)).status, 200, "no email is fine");
  assert.equal((await c.post("/enquiries", { ...base, email: "not-an-email" })).status, 400, "a wrong email is still refused");
  assert.equal((await c.post("/enquiries", { ...base, name: "" })).status, 400, "name is required");
  assert.equal((await c.post("/enquiries", { ...base, phone: "123" })).status, 400, "mobile is required");
});

test("enquiry: a builder or developer must give the company name, an owner's is dropped", async () => {
  const admin = await as("admin"), c = new Client(), base = { name: "Builder Co", phone: "9876543212", sellerType: "developer", property: "Apartment", city: "Chennai" };
  const miss = await c.post("/enquiries", base);
  assert.equal(miss.status, 400); assert.ok(miss.data.fieldErrors.company, "company required for a developer");
  assert.equal((await c.post("/enquiries", { ...base, company: "  Sri Builders  ", email: "dev@example.in" })).status, 200);
  assert.equal((await admin.get("/admin/enquiries")).data.find((x) => x.email === "dev@example.in").company, "Sri Builders", "trimmed and saved");
  assert.equal((await c.post("/enquiries", { ...base, sellerType: "owner", company: "Ignored Ltd", email: "own@example.in" })).status, 200);
  assert.equal((await admin.get("/admin/enquiries")).data.find((x) => x.email === "own@example.in").company, "", "an owner has no company");
});

test("a draft keeps the price, EMD and times it was given", async () => {
  const admin = await as("admin"), bidder = await as("bidder1024");
  const start = hours(24), end = hours(48);
  const d = await admin.post("/admin/lots", lotBody({ draft: true, base: 4_500_000, step: 25_000, emd: 300_000, start, end }));
  assert.equal(d.status, 200);
  assert.equal(d.data.draft, true); assert.equal(d.data.base, 4_500_000); assert.equal(d.data.step, 25_000); assert.equal(d.data.emd, 300_000);
  assert.equal(d.data.start, start); assert.equal(d.data.end, end);
  const bare = (await admin.post("/admin/lots", { title: "Bare draft", type: "Plots", city: "Salem", state: "Tamil Nadu", address: "1 Main Road", draft: true })).data;
  assert.equal(bare.draft, true, "a draft needs only the property details");
  assert.ok(!(await bidder.get("/lots")).data.some((l) => l.id === d.data.id || l.id === bare.id), "bidders never see drafts");
  assert.equal((await bidder.get(`/lots/${d.data.id}`)).status, 404);
});

test("yet to be scheduled: only announced drafts are public, with no price or dates; closed no-bid listings can return", async () => {
  const admin = await as("admin"), bidder = await as("bidder1024"), visitor = new Client();
  const stage = (id, announced) => admin.req("PATCH", `/admin/lots/${id}`, { announced });
  const soon = async (id) => (await visitor.get("/public/lots/soon")).data.find((l) => l.id === id);
  const d = (await admin.post("/admin/lots", lotBody({ draft: true, base: 4_500_000, start: hours(24), end: hours(48) }))).data;
  assert.equal(await soon(d.id), undefined, "a plain draft stays private");
  assert.equal((await stage(d.id, true)).status, 200);
  const card = await soon(d.id);
  assert.ok(card, "an announced draft is public");
  for (const k of ["base", "emd", "start", "end", "address", "locality"]) assert.equal(card[k], undefined, `${k} is not sent`);
  assert.equal((await visitor.get(`/public/lots/${d.id}`)).status, 404, "it has no public lot page yet");
  assert.equal((await bidder.post(`/lots/${d.id}/bid`, { amount: 4_500_000 })).status >= 400, true, "it cannot be bid on");
  assert.equal((await stage(d.id, false)).status, 200);
  assert.equal(await soon(d.id), undefined, "hidden again");
  const upcoming = (await admin.post("/admin/lots", lotBody({ start: hours(24), end: hours(48) }))).data;
  assert.equal((await stage(upcoming.id, false)).status, 409, "a scheduled auction cannot be moved");
  const closed = (await admin.post("/admin/lots", lotBody({ start: hours(-2), end: hours(-1) }))).data;
  const back = await stage(closed.id, false);
  assert.equal(back.status, 200, "a closed listing with no bids can return");
  assert.equal(back.data.draft, true); assert.equal(back.data.start, 1, "its old times are cleared");
});

test("bulk upload: admin only, 1 to 10 rows, drafts only, unsafe photo links refused", async () => {
  const admin = await as("admin"), bidder = await as("bidder1024");
  const row = (n, o = {}) => ({ row: n, title: `Imported ${n}`, type: "Apartment", city: "Chennai", state: "Tamil Nadu", address: `${n} Import Street`, ...o });
  assert.equal((await bidder.post("/admin/lots/import", { rows: [row(2)] })).status, 403);
  assert.equal((await new Client().post("/admin/lots/import", { rows: [row(2)] })).status, 401);
  assert.equal((await admin.post("/admin/lots/import", { rows: [] })).status, 400, "no rows");
  assert.equal((await admin.post("/admin/lots/import", { rows: Array.from({ length: 11 }, (_, i) => row(i + 2)) })).status, 400, "over 10 rows");
  const photos = ["http://example.com/a.jpg", "https://127.0.0.1/a.jpg", "https://localhost/a.jpg", "https://10.1.2.3/a.jpg", "https://169.254.169.254/latest/meta-data", "https://[::1]/a.jpg", "not a link"];
  const r = await admin.post("/admin/lots/import", { file: "test-sheet.xlsx", rows: [row(2, { base: 9_800_000, start: hours(24), end: hours(72), photos }), row(3, { title: "", type: "Castle" })] });
  assert.equal(r.status, 200);
  const [ok, bad] = r.data.results;
  assert.ok(ok.id, "the good row becomes a listing"); assert.equal(ok.photos, 0, "no unsafe photo was fetched");
  assert.equal(ok.failed.length, photos.length, "every unsafe link is reported");
  const why = ok.failed.join("\n");
  assert.match(why, /Only https/); assert.match(why, /cannot be used/); assert.match(why, /not a web link/);
  assert.doesNotMatch(why, /storage is not set up/, "a bad link is refused before storage is even tried");
  assert.ok(bad.errors.title && bad.errors.type, "the bad row says what is wrong"); assert.equal(bad.id, undefined);
  const lot = (await admin.get(`/lots/${ok.id}`)).data;
  assert.equal(lot.draft, true, "always a draft, even with price and times"); assert.equal(lot.base, 9_800_000); assert.equal(lot.visibility, "public");
  assert.equal((await bidder.get(`/lots/${ok.id}`)).status, 404, "bidders cannot see it");
  const audit = (await admin.get("/admin/audit")).data;
  assert.ok(audit.some((a) => /import/.test(a.action) && /test-sheet\.xlsx/.test(JSON.stringify(a))), "the import is in the audit log");
});

test("push subscriptions: bidders only, https push services only, removable", async () => {
  const admin = await as("admin"), bidder = await as("bidder1024");
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/test-" + Date.now(), keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } };
  assert.equal((await new Client().post("/me/push", sub)).status, 401);
  assert.equal((await admin.post("/me/push", sub)).status, 403, "admins get no bid notices");
  assert.equal((await bidder.post("/me/push", { ...sub, endpoint: "http://127.0.0.1/x" })).status, 400, "only https push services");
  assert.equal((await bidder.post("/me/push", { endpoint: sub.endpoint })).status, 400, "keys are required");
  assert.equal((await bidder.post("/me/push", sub)).status, 200);
  assert.equal((await bidder.post("/me/push", sub)).status, 200, "subscribing twice is fine");
  assert.equal((await bidder.req("DELETE", "/me/push", { endpoint: sub.endpoint })).status, 200);
});
