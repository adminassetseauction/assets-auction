"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "./ui";

// Push notices: outbid, closing within the hour, won, and new matches for a saved search. The server half is server/push.ts.

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
type State = "loading" | "unsupported" | "install" | "denied" | "on" | "off";

const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
const supported = () => !!KEY && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;

/** Stop notices on this device. Called on log out, so a shared phone does not keep getting the last person's. */
export async function pushOff() {
  try {
    const s = supported() ? await current() : null;
    if (!s) return;
    await api("/me/push", { method: "DELETE", body: { endpoint: s.endpoint } }).catch(() => {});
    await s.unsubscribe();
  } catch { /* the browser refused: the server drops the subscription the next time a push bounces */ }
}

export function usePush() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    (async () => {
      const s: State = !supported() ? (ios() ? "install" : "unsupported") : Notification.permission === "denied" ? "denied" : (await current()) ? "on" : "off";
      if (live) setState(s);
    })().catch(() => live && setState("unsupported"));
    return () => { live = false; };
  }, []);

  const turnOn = async () => {
    setBusy(true); setError("");
    try {
      // Asked only after a tap: browsers block permission prompts that appear on their own.
      if ((await Notification.requestPermission()) !== "granted") { setState(Notification.permission === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: KEY });
      await api("/me/push", { body: sub.toJSON() });
      setState("on");
    } catch { setError("Notifications could not be turned on. Try again."); } finally { setBusy(false); }
  };
  const turnOff = async () => { setBusy(true); await pushOff(); setState("off"); setBusy(false); };
  return { state, busy, error, turnOn, turnOff };
}

export const pushLabel = (s: State) => ({ loading: "", unsupported: "Not available in this browser", install: "Install the app first", denied: "Blocked in browser settings", on: "On for this device", off: "Off" })[s];

export function PushSwitch({ push }: { push: ReturnType<typeof usePush> }) {
  const { state, busy, error, turnOn, turnOff } = push;
  const why = {
    loading: "", on: "", off: "",
    unsupported: "This browser cannot show notifications. Try Chrome on Android, or the installed app on an iPhone.",
    install: "On an iPhone, notifications work in the installed app. Tap Share, then “Add to Home Screen”, open the app from there and come back here.",
    denied: "Notifications are blocked for this site. Allow them in your browser or phone settings, then reload this page.",
  }[state];
  return (
    <div className="grid gap-4">
      <p className="text-sm text-ink-2">Get a notice on this device when someone outbids you, when an auction you follow closes within the hour, when you win, and when a new property fits a saved search.</p>
      {why && <p className="text-sm text-muted">{why}</p>}
      {state === "on" && <Button variant="secondary" disabled={busy} onClick={turnOff}>{busy ? "Turning off…" : "Turn off notifications"}</Button>}
      {state === "off" && <Button disabled={busy} onClick={turnOn}>{busy ? "Turning on…" : "Turn on notifications"}</Button>}
      {error && <p role="alert" className="text-sm text-brick">{error}</p>}
    </div>
  );
}
