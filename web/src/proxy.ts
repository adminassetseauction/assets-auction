import { NextResponse, type NextRequest } from "next/server";

// Route guard. Logged-out visitors at / see the landing page; other pages send them to /login and back afterwards; a wrong role sees a clear message.
const OPEN = ["/login", "/get-verified", "/welcome", "/browse", "/terms", "/privacy"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (process.env.DEV_AS && process.env.NODE_ENV !== "production") return NextResponse.next(); // local testing, see userForToken
  const sid = req.cookies.get("sid")?.value;
  // One address for the landing page: logged-out visitors see it at /, so /welcome redirects there (query kept).
  if (pathname === "/welcome" && !sid) { const url = req.nextUrl.clone(); url.pathname = "/"; return NextResponse.redirect(url, 308); }
  // One address per auction: /auctions/[id]. Old /lot/[id] links redirect there; logged-out visitors are served the public lot page at it.
  const lot = /^\/(lot|auctions)\/(\d+)$/.exec(pathname);
  if (lot?.[1] === "lot") { const url = req.nextUrl.clone(); url.pathname = `/auctions/${lot[2]}`; return NextResponse.redirect(url, 308); }
  if (lot && !sid) { const url = req.nextUrl.clone(); url.pathname = `/lot/${lot[2]}`; return NextResponse.rewrite(url); }
  if (OPEN.some((p) => pathname === p) || /^\/upcoming\/\d+$/.test(pathname)) return NextResponse.next();

  if (!sid) {
    if (pathname === "/") { const url = req.nextUrl.clone(); url.pathname = "/welcome"; return NextResponse.rewrite(url); } // logged-out visitors get the landing page, ?goal=sell and all
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const role = req.cookies.get("role")?.value;
  const need = pathname.startsWith("/admin") ? "admin" : pathname.startsWith("/my-bids") || pathname.startsWith("/watchlist") ? "bidder" : null;
  if (need && role !== need) {
    const url = new URL("/forbidden", req.url);
    url.searchParams.set("need", need);
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

// app icons and the install manifest must load for everyone, signed in or not
export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|icons/|manifest.webmanifest|sw.js|dev|demo).*)"] };
