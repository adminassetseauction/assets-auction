import { auth, body, fail, json } from "@/server/http";
import { sendLogin } from "@/server/mail";
import { decideApplication, setCheck } from "@/server/ops";

// PATCH { check, value }: record the result of one verification check (ok, wait or no).
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { check, value } = await body<{ check?: string; value?: string }>(req);
  if (!check || !["ok", "wait", "no"].includes(value ?? "")) return fail("Choose a check and a result.", 400);
  return await setCheck((await ctx.params).id, check, value as "ok" | "wait" | "no", u.id) ? json({ ok: true }) : fail("Application not found.", 404);
}

// POST { approve: boolean }. Approving emails the new login to the applicant and returns it, shown once.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { approve } = await body<{ approve?: boolean }>(req);
  const r = await decideApplication((await ctx.params).id, !!approve, u.id);
  if (r === "blocked") return fail("Finish all checks before approving.", 409);
  if (!r) return json({ ok: true });
  const { email, name, ...creds } = r;
  // The login is also shown to the admin, so a failed email never loses it.
  return json({ ...creds, emailed: await sendLogin(email, name, creds.username, creds.password) });
}
