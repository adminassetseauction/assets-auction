import { body, clientIp, fail, json } from "@/server/http";
import { applyToBid } from "@/server/ops";
import { parseApplicant } from "@/server/validate";

// Public: the "Get verified" form.
export async function POST(req: Request) {
  const r = parseApplicant(await body<Record<string, string>>(req));
  if ("errors" in r) return fail("Check the highlighted fields.", 400, { fieldErrors: r.errors });
  const err = await applyToBid(r.ok, clientIp(req));
  if (err) return fail(err.error, err.status);
  return json({ ok: true });
}
