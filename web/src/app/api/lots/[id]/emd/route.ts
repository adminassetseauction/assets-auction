import { auth, body, fail, json } from "@/server/http";
import { payEmd } from "@/server/ops";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  const { utr, amount } = await body<{ utr?: string; amount?: number }>(req);
  const err = await payEmd(u, Number((await ctx.params).id), String(utr ?? ""), Number(amount));
  return err ? fail(err, 400, { fieldErrors: { [/amount/i.test(err) ? "amount" : "utr"]: err } }) : json({ ok: true });
}
