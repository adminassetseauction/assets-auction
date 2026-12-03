import { auth, body, fail, json } from "@/server/http";
import { advanceSettlement } from "@/server/ops";
import { parseTxn } from "@/server/validate";

// POST /api/admin/settlements/:lotId/deposit | balance | default. Deposit and balance take { mode, ref }: how the money arrived.
export async function POST(req: Request, ctx: { params: Promise<{ id: string; action: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { id, action } = await ctx.params;
  let txn;
  if (action === "deposit" || action === "balance") {
    const t = parseTxn(await body(req));
    if ("error" in t) return fail(t.error);
    txn = t.txn;
  }
  const r = await advanceSettlement(Number(id), action, u.id, txn);
  if (r === "missing") return fail("Settlement not found.", 404);
  return r === "ok" ? json({ ok: true }) : fail("That step does not apply to this sale in its current state.", 409);
}
