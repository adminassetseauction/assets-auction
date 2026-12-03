import { auth, body, cookie, fail, json } from "@/server/http";
import { changePassword } from "@/server/ops";
import { passwordRule } from "@/lib/schemas";

export async function POST(req: Request) {
  const u = await auth(req);
  if (u instanceof Response) return u;
  const { current, next } = await body<{ current?: string; next?: string }>(req);
  const rule = passwordRule.safeParse(next);
  if (!rule.success) return fail(rule.error.issues[0].message, 400, { fieldErrors: { next: rule.error.issues[0].message } });
  const err = await changePassword(u.id, cookie(req, "sid"), String(current ?? ""), rule.data);
  return err ? fail(err, 400, { fieldErrors: { current: err } }) : json({ ok: true });
}
