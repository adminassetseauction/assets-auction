import { auth, body, fail, json } from "@/server/http";
import { dropSub, saveSub, subFrom } from "@/server/push";

// POST the browser's PushSubscription to turn notices on for this device; DELETE { endpoint } turns them off.
export async function POST(req: Request) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  const s = subFrom(await body(req));
  if (!s) return fail("That is not a push subscription.");
  await saveSub(u.id, s);
  return json({ ok: true });
}

export async function DELETE(req: Request) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  const { endpoint } = await body<{ endpoint?: unknown }>(req);
  if (typeof endpoint === "string") await dropSub(u.id, endpoint);
  return json({ ok: true });
}
