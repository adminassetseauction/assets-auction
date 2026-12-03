import { auth, fail, json } from "@/server/http";
import { countView, detail } from "@/server/ops";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req);
  if (u instanceof Response) return u;
  const l = await detail(u, Number((await ctx.params).id));
  if (l && u.role === "bidder") await countView(l.id);
  return l ? json(l) : fail("Auction not found.", 404);
}
