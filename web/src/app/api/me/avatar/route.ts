import { auth, body, fail, json } from "@/server/http";
import { setAvatar } from "@/server/ops";

export async function POST(req: Request) {
  const u = await auth(req);
  if (u instanceof Response) return u;
  const { image } = await body<{ image?: string }>(req);
  const err = await setAvatar(u.id, String(image ?? ""));
  return err ? fail(err, 400) : json({ ok: true });
}

export async function DELETE(req: Request) {
  const u = await auth(req);
  if (u instanceof Response) return u;
  await setAvatar(u.id, null);
  return json({ ok: true });
}
