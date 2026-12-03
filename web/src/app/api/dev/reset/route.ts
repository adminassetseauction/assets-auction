import { auth, fail, json } from "@/server/http";
import { reset } from "@/server/ops";

// Demo only: wipe and reseed with fresh times. Answers 404 unless ALLOW_DEMO_RESET is "1" (anyone) or "admin" (admins only).
export async function POST(req: Request) {
  if (process.env.ALLOW_DEMO_RESET === "admin") { const u = await auth(req, "admin"); if (u instanceof Response) return u; }
  if (!(await reset())) return fail("Not found.", 404);
  return json({ ok: true }, 200, { "Set-Cookie": "sid=; Path=/; Max-Age=0" });
}
