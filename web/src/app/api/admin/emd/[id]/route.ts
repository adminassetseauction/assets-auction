import { auth, body, fail, json } from "@/server/http";
import { confirmEmd } from "@/server/ops";
import { parseTxn } from "@/server/validate";

// The company has seen the bidder's earnest money arrive. Body { mode, ref }: how it came, and its reference (cash may have none).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const t = parseTxn(await body(req));
  if ("error" in t) return fail(t.error);
  return (await confirmEmd((await ctx.params).id, t.txn, u.id)) ? json({ ok: true }) : fail("Payment not found.", 404);
}
