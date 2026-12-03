import { fail, json } from "@/server/http";
import { publicLot } from "@/server/ops";

// Public, no login: one public listing for the logged-out lot page.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const l = await publicLot(Number((await ctx.params).id));
  if (!l) return fail("Auction not found.", 404);
  const res = json(l);
  res.headers.set("Cache-Control", "public, s-maxage=10, stale-while-revalidate=30");
  return res;
}
