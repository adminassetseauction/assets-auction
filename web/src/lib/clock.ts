"use client";
import { useSyncExternalStore } from "react";

// One shared 1-second ticker for the whole page. Components subscribe to the second they show,
// so a tick never rebuilds a page or steals keyboard focus.
const subs = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let snap = 0;

const subscribe = (cb: () => void) => {
  subs.add(cb);
  if (!timer) { snap = Math.floor(Date.now() / 1000) * 1000; timer = setInterval(() => { snap = Math.floor(Date.now() / 1000) * 1000; subs.forEach((s) => s()); }, 1000); }
  return () => { subs.delete(cb); if (!subs.size && timer) { clearInterval(timer); timer = undefined; } };
};
const read = () => (timer ? snap : Math.floor(Date.now() / 1000) * 1000);

/** The current time in ms, corrected by `offset` (server clock minus this device's clock). Changes once a second. */
export function useNow(offset = 0): number {
  return useSyncExternalStore(subscribe, read, () => 0) + offset;
}
