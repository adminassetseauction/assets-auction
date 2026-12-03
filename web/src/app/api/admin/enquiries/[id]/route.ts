import { auth, body, fail, json } from "@/server/http";
import { setEnquiryStatus } from "@/server/ops";

// PATCH { status }: new, contacted, listed or closed.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { status } = await body<{ status?: string }>(req);
  return await setEnquiryStatus(Number((await ctx.params).id), status ?? "", u.id) ? json({ ok: true }) : fail("Enquiry not found.", 404);
}
