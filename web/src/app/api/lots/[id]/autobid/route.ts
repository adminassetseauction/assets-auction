import { after } from "next/server";
import { auth, body, fail, json, num } from "@/server/http";
import { notifyOutbid, sweepSoon } from "@/server/notify";
import { setAutoBid } from "@/server/ops";

// Body { cap: rupees } sets your limit; { cap: null } stops auto-bidding on this lot.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  const { cap } = await body<{ cap?: unknown }>(req);
  const id = Number((await ctx.params).id);
  const r = await setAutoBid(id, u, cap === null ? null : num(cap));
  if (!r.ok) return fail(r.error, r.status, r.min ? { min: r.min } : undefined);
  const { outbid, amount } = r;
  after(() => notifyOutbid(id, outbid, amount));
  after(sweepSoon);
  return json({ ok: true });
}
