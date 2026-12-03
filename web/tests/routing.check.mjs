// Routing check against a running app: BASE_URL=http://localhost:3300 node tests/routing.check.mjs (use the local scratch database, it resets the demo data).
import { chromium } from "playwright";
const B = process.env.BASE_URL ?? "http://localhost:3300";
const b = await chromium.launch({ channel: "chrome" });
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  -> " + extra}`); };

// ---- logged out
const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const go = async (u) => { const r = await p.goto(B + u, { waitUntil: "networkidle" }); return r?.status(); };

ok("/ shows the landing page, URL stays /", (await go("/")) === 200 && new URL(p.url()).pathname === "/" && (await p.locator("#explore").count()) === 1);
await go("/welcome"); ok("/welcome redirects to / (one address for the landing page)", new URL(p.url()).pathname === "/", p.url());
for (const u of ["/browse", "/login", "/get-verified", "/terms", "/privacy"]) { const s = await go(u); ok(`open page ${u}`, s === 200 && new URL(p.url()).pathname === u, `${s} ${p.url()}`); }
const lots = await (await ctx.request.get(B + "/api/public/lots")).json();
const lotId = lots[0].id;
ok(`public lot page /lot/${lotId}`, (await go(`/lot/${lotId}`)) === 200 && (await p.locator("h1").count()) > 0);
const s404 = await go("/lot/999999"); ok("unknown public lot does not crash (404 or message)", s404 === 404 || s404 === 200, String(s404));
await go("/no-such-page"); ok("logged-out unknown route goes to /login (by design)", new URL(p.url()).pathname === "/login", p.url());

await go(`/auctions/${lotId}`); ok(`logged out /auctions/${lotId} shows the public lot page at the same address`, new URL(p.url()).pathname === `/auctions/${lotId}` && (await p.getByRole("link", { name: /Log in to bid/ }).count()) > 0, p.url());
for (const u of ["/admin", "/admin/listings", "/admin/enquiries", "/my-bids", "/watchlist", "/profile"]) {
  await go(u);
  const q = new URL(p.url());
  ok(`logged out ${u} -> /login?next=${u}`, q.pathname === "/login" && q.searchParams.get("next") === u, p.url());
}

// ---- every internal link on the landing page
await go("/welcome");
const hrefs = await p.locator("a[href]").evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute("href")))]);
const internal = hrefs.filter((h) => h && h.startsWith("/") || h?.startsWith("#"));
let bad = [];
for (const h of internal) {
  if (h.startsWith("#")) { if (h.length > 1 && (await p.locator(h).count()) !== 1) bad.push(`${h} (no target)`); continue; }
  const r = await ctx.request.get(B + h, { maxRedirects: 5 });
  if (r.status() >= 400) bad.push(`${h} (${r.status()})`);
}
ok(`all ${internal.length} internal links on /welcome resolve`, bad.length === 0, bad.join(", "));

// ---- a lot card opens the auction; /browse reads its filters from readable links
await go("/");
const card = await p.locator("a[href^='/auctions/']").first().getAttribute("href");
await p.goto(B + card, { waitUntil: "networkidle" });
ok(`lot card -> ${card} (public lot page)`, new URL(p.url()).pathname === card && (await p.locator("h1").count()) > 0, p.url());
await go("/lot/" + lotId); ok("old /lot/:id links go to /auctions/:id", new URL(p.url()).pathname === `/auctions/${lotId}`, p.url());
await go("/browse?type=Plots"); await p.waitForTimeout(1500);
const types = await p.locator("main a[href^='/auctions/'], a[href^='/auctions/']").evaluateAll((a) => a.map((x) => x.textContent));
ok(`/browse?type=Plots shows only plots (${types.length} cards)`, types.length > 0 && types.every((t) => /plot/i.test(t)), types.slice(0, 3).join(" | "));
await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(1500);
ok("/browse reload keeps the filter", new URL(p.url()).searchParams.get("type") === "Plots" && (await p.locator("a[href^='/auctions/']").count()) === types.length);

// ---- login flow and role guard
const login = async (c, username, role) => { const r = await c.request.post(B + "/api/login", { data: { username, password: "demo1234", ...(role ? { as: role } : {}) } }); return r.status(); };
const bctx = await b.newContext({ viewport: { width: 1360, height: 900 } }); const bp = await bctx.newPage();
ok("bidder login via API", (await login(bctx, "bidder1031")) === 200);
await bp.goto(B + "/admin", { waitUntil: "networkidle" });
ok("bidder opening /admin sees the forbidden message", /need|admin|not allowed|forbidden/i.test(await bp.locator("body").innerText()) && !(await bp.locator("a[href='/admin/listings']").count()), bp.url());
await bp.goto(B + "/my-bids", { waitUntil: "networkidle" }); ok("bidder opens /my-bids", new URL(bp.url()).pathname === "/my-bids");
await bp.goto(B + "/", { waitUntil: "networkidle" }); ok("bidder at / sees the portal (not the landing)", (await bp.locator("#explore").count()) === 0, bp.url());
const lotLink = await bp.locator("a[href^='/auctions/']").first().getAttribute("href").catch(() => null);
if (lotLink) { await bp.goto(B + lotLink, { waitUntil: "networkidle" }); ok(`bidder opens ${lotLink}`, new URL(bp.url()).pathname === lotLink); }
await bp.goto(B + "/lot/" + lotId, { waitUntil: "networkidle" }); ok("bidder opening an old /lot link lands on the auction", new URL(bp.url()).pathname === `/auctions/${lotId}`, bp.url());
await bp.goto(B + "/watchlist", { waitUntil: "networkidle" }); ok("bidder opens /watchlist", new URL(bp.url()).pathname === "/watchlist" && /Watchlist/.test(await bp.locator("h1").first().innerText()));
await bp.goto(B + "/profile", { waitUntil: "networkidle" }); ok("bidder opens /profile", new URL(bp.url()).pathname === "/profile");

const actx = await b.newContext({ viewport: { width: 1360, height: 900 } }); const ap = await actx.newPage();
ok("admin login via API", (await login(actx, "admin")) === 200);
const REDIR = { "/admin": "/", "/admin/people": "/admin/bidders", "/admin/verification": "/admin/bidders" };
for (const u of ["/admin", "/admin/listings", "/admin/listings/new", "/admin/bidders", "/admin/people", "/admin/verification", "/admin/enquiries", "/profile"]) {
  const r = await ap.goto(B + u, { waitUntil: "networkidle" }); ok(`admin opens ${u}`, r?.status() === 200 && new URL(ap.url()).pathname === (REDIR[u] ?? u), `${r?.status()} ${ap.url()}`);
}
{ const r = await ap.goto(B + "/no-such-page", { waitUntil: "networkidle" }); ok("logged-in unknown route is 404", r?.status() === 404, String(r?.status())); }
await ap.goto(B + "/watchlist", { waitUntil: "networkidle" }); ok("admin opening /watchlist is refused", /bidder|need|not allowed|forbidden/i.test(await ap.locator("body").innerText()), ap.url());
for (const u of ["/admin/listings/import"]) { const r = await ap.goto(B + u, { waitUntil: "networkidle" }); ok(`admin opens ${u}`, r?.status() === 200 && new URL(ap.url()).pathname === u, `${r?.status()} ${ap.url()}`); }
await ap.goto(B + "/my-bids", { waitUntil: "networkidle" }); ok("admin opening /my-bids is refused", /bidder|need|not allowed|forbidden/i.test(await ap.locator("body").innerText()), ap.url());

// login page: next param returns the user to the page they wanted
const nctx = await b.newContext(); const np = await nctx.newPage();
await np.goto(B + "/my-bids", { waitUntil: "networkidle" });
ok("deep link redirects to /login?next=/my-bids", np.url().includes("/login") && np.url().includes("next="), np.url());

ok("no browser errors on the pages visited", errs.filter((e) => !/401|403|404|Failed to load resource/.test(e)).length === 0, errs.slice(0, 3).join(" | "));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
