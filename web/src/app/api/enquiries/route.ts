import { body, clientIp, fail, json } from "@/server/http";
import { sendEnquiry } from "@/server/mail";
import { addEnquiry } from "@/server/ops";
import { parseEnquiry } from "@/server/validate";

// Public: the landing page's "sell your property" form. Saved first, then the team is emailed; a failed email loses nothing.
export async function POST(req: Request) {
  const r = parseEnquiry(await body<Record<string, string>>(req));
  if ("errors" in r) return fail("Check the highlighted fields.", 400, { fieldErrors: r.errors });
  const err = await addEnquiry(r.ok, clientIp(req));
  if (err?.status === 208) return json({ ok: true });
  if (err) return fail(err.error, err.status);
  await sendEnquiry(r.ok);
  return json({ ok: true });
}
