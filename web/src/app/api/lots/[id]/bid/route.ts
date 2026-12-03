import { after } from "next/server";
import { auth, body, fail, json, num } from "@/server/http";
import { notifyOutbid, sweepSoon } from "@/server/notify";
import { placeBid } from "@/server/ops";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  const { amount } = await body<{ amount?: unknown }>(req);
  const id = Number((await ctx.params).id);
  const r = await placeBid(id, u, num(amount));
  if (!r.ok) return fail(r.error, r.status, r.min ? { min: r.min } : undefined);
  // The email goes after the answer, so the bidder is never kept waiting on the mail server.
  const { outbid, amount: now } = r;
  after(() => notifyOutbid(id, outbid, now));
  after(sweepSoon);
  return json({ ok: true });
}
