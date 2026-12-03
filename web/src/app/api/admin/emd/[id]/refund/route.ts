import { auth, body, fail, json } from "@/server/http";
import { markRefunded } from "@/server/ops";
import { parseTxn } from "@/server/validate";

// The losing bidder's earnest money has been sent back. Body { mode, ref }: how it was sent and its reference, so the refund can be traced.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const t = parseTxn(await body(req));
  if ("error" in t) return fail(t.error);
  return (await markRefunded((await ctx.params).id, t.txn, u.id)) ? json({ ok: true }) : fail("No refund is due for that payment.", 404);
}
