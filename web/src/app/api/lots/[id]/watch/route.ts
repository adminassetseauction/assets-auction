import { auth, json } from "@/server/http";
import { toggleWatch } from "@/server/ops";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  return json({ watching: await toggleWatch(u, Number((await ctx.params).id)) });
}
