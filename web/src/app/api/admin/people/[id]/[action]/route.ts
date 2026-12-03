import { auth, body, fail, json } from "@/server/http";
import { resetPassword, setActive } from "@/server/ops";

// POST /api/admin/people/:id/reset  -> new password, shown once.  POST .../active { active } -> enable or disable.
export async function POST(req: Request, ctx: { params: Promise<{ id: string; action: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { id, action } = await ctx.params;
  if (action === "reset") { const r = await resetPassword(id, u.id); return r ? json(r) : fail("Bidder not found.", 404); }
  if (action === "active") { const { active } = await body<{ active?: boolean }>(req); return await setActive(id, !!active, u.id) ? json({ ok: true }) : fail("Bidder not found.", 404); }
  return fail("Not found.", 404);
}
