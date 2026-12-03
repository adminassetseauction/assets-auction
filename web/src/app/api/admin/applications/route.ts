import { auth, body, fail, json } from "@/server/http";
import { applications, applyToBid } from "@/server/ops";
import { parseApplicant } from "@/server/validate";

export async function GET(req: Request) {
  const u = await auth(req, "admin");
  return u instanceof Response ? u : json(await applications());
}

// The company adds an applicant it has been introduced to; the checks then start as pending.
export async function POST(req: Request) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const r = parseApplicant(await body<Record<string, string>>(req));
  if ("errors" in r) return fail("Check the highlighted fields.", 400, { fieldErrors: r.errors });
  const err = await applyToBid(r.ok);
  if (err) return fail(err.error, 409);
  return json({ ok: true });
}
