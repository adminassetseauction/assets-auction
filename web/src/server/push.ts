// Push notices to the phone or browser, next to the emails. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY
// (make a pair with `npx web-push generate-vapid-keys`). Without them nothing is pushed and the Profile switch stays hidden.
import webpush from "web-push";
import { db } from "./db";

const keys = () => {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  return pub && priv ? { pub, priv } : null;
};

export type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

/** The browser's subscription, or null when it is not one. Only https push services are accepted. */
export function subFrom(v: unknown): Sub | null {
  const s = v as Sub | null;
  const ok = typeof s?.endpoint === "string" && s.endpoint.length < 1000 && URL.canParse(s.endpoint) && new URL(s.endpoint).protocol === "https:"
    && typeof s.keys?.p256dh === "string" && s.keys.p256dh.length < 200 && typeof s.keys?.auth === "string" && s.keys.auth.length < 100;
  return ok ? { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } } : null;
}

export async function saveSub(uid: string, s: Sub) {
  const q = await db();
  await q`insert into push_sub (endpoint, user_id, p256dh, auth, at) values (${s.endpoint}, ${uid}, ${s.keys.p256dh}, ${s.keys.auth}, ${Date.now()})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, at = excluded.at`;
}

export async function dropSub(uid: string, endpoint: string) {
  const q = await db();
  await q`delete from push_sub where endpoint = ${endpoint} and user_id = ${uid}`;
}

/** Push to every device the person turned notices on for. Never throws; dead subscriptions are removed. */
export async function pushTo(uid: string, msg: { title: string; body: string; url: string; tag?: string }) {
  const k = keys();
  if (!k) return;
  const q = await db();
  const subs = await q<{ endpoint: string; p256dh: string; auth: string }[]>`select endpoint, p256dh, auth from push_sub where user_id = ${uid}`;
  const payload = JSON.stringify(msg);
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
        { vapidDetails: { subject: process.env.SITE_URL ?? "https://assetseauction.online", publicKey: k.pub, privateKey: k.priv }, TTL: 3600, timeout: 8000 });
    } catch (e) {
      // 404/410: the person turned notices off in the browser or uninstalled the app
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await q`delete from push_sub where endpoint = ${s.endpoint}`;
    }
  }
}
