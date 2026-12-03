import { auth, fail, json } from "@/server/http";
import { deleteSearch } from "@/server/ops";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  return (await deleteSearch(u.id, Number((await ctx.params).id))) ? json({ ok: true }) : fail("Saved search not found.", 404);
}
