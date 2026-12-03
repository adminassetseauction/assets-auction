"use client";
import { useState, useSyncExternalStore } from "react";
import { Icon } from "./icons";

// "Get the app", as CarWale does on its phone pages. The site installs from the browser (see app/manifest.ts): Android
// browsers hand us an install prompt; iPhones have none, so they get the two taps instead.

interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

// The browser offers the prompt once, early, so it is caught as soon as this file loads.
let offer: InstallPrompt | null = null;
const subs = new Set<() => void>();
const changed = () => subs.forEach((f) => f());
if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e as InstallPrompt; changed(); });
  addEventListener("appinstalled", () => { offer = null; changed(); });
}
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

const KEY = "install-dismissed", QUIET = 14 * 864e5; // a dismissed banner stays away for two weeks
const quiet = () => { try { return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < QUIET; } catch { return false; } };

/** "ios" for Safari on an iPhone or iPad not yet installed, "prompt" when the browser can install, else null. */
function useInstall() {
  const prompt = useSyncExternalStore(subscribe, () => offer, () => null);
  const ios = useSyncExternalStore(() => () => {}, () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone, () => false);
  const app = useSyncExternalStore(() => () => {}, () => matchMedia("(display-mode: standalone)").matches, () => true);
  return app ? null : prompt ? "prompt" : ios ? "ios" : null;
}

export function InstallBanner() {
  const kind = useInstall();
  const [gone, setGone] = useState(quiet);
  if (!kind || gone) return null;
  const hide = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode: hides for this visit only */ } setGone(true); };
  const install = async () => { await offer?.prompt(); const r = await offer?.userChoice; offer = null; changed(); if (r?.outcome !== "accepted") hide(); };
  return (
    <div role="region" aria-label="Install the app" className="flex items-center gap-3 border-b border-line bg-sheet px-4 py-2.5 lg:hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" className="size-10 shrink-0 rounded-[10px] border border-line" />
      <p className="min-w-0 flex-1 text-[13px] leading-snug">
        <b className="block text-sm">Assets eAuction app</b>
        {kind === "prompt" ? "Bid faster from your home screen." : <>Tap <span className="inline-flex translate-y-0.5" aria-label="Share"><ShareIcon /></span> then “Add to Home Screen”.</>}
      </p>
      {kind === "prompt" && <button type="button" onClick={install} className="h-8 shrink-0 rounded-[8px] bg-cta px-3.5 text-[13px] font-semibold text-on-cta">Install</button>}
      <button type="button" onClick={hide} aria-label="Not now" className="grid size-8 shrink-0 place-items-center rounded-full text-muted"><Icon name="x" className="size-4" /></button>
    </div>
  );
}

/** iOS's share symbol, so the hint matches what the person sees in Safari. */
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
);
