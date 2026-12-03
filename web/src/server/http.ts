import type { Role } from "@/lib/types";
import { userForToken } from "./ops";
import type { UserRec } from "./db";

export const json = (data: unknown, status = 200, headers?: HeadersInit) => Response.json(data, { status, headers });
export const fail = (error: string, status = 400, extra?: Record<string, unknown>) => json({ error, ...extra }, status);

export function cookie(req: Request, name: string): string | undefined {
  const m = req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m?.[1];
}

/** Returns the signed-in user, or a ready-made error response. */
export async function auth(req: Request, need?: Role): Promise<UserRec | Response> {
  const sid = cookie(req, "sid"), u = await userForToken(sid);
  if (!u && sid) {
    // An expired or revoked session: drop its cookies, so the proxy treats the visitor as logged out again
    // (the public landing and lot pages instead of a bounce to /login).
    const h = new Headers();
    h.append("Set-Cookie", "sid=; Path=/; Max-Age=0");
    h.append("Set-Cookie", "role=; Path=/; Max-Age=0");
    return json({ error: "Please log in.", expired: true }, 401, h);
  }
  if (!u) return fail("Please log in.", 401);
  if (need && u.role !== need) return fail("You do not have access to this.", 403);
  return u;
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { return {} as T; }
}

/** Best guess at the caller's address behind a proxy; used only for rate limits. */
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

export const num = (v: unknown) => (typeof v === "number" ? v : Number(v));
