"use client";
import { useSyncExternalStore } from "react";
import { Icon } from "./icons";

const isDark = () =>
  document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const mq = matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => { listeners.delete(cb); mq.removeEventListener("change", cb); };
};

export type ThemeChoice = "system" | "light" | "dark";
const choice = (): ThemeChoice => (document.documentElement.dataset.theme as ThemeChoice | undefined) ?? "system";
/** What the person picked: "system" means follow the device setting. */
export const useThemeChoice = () => useSyncExternalStore(subscribe, choice, () => "system" as ThemeChoice);
export function setTheme(t: ThemeChoice) {
  if (t === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  try { if (t === "system") localStorage.removeItem("theme"); else localStorage.setItem("theme", t); } catch { /* private mode: the choice lasts for this visit */ }
  listeners.forEach((l) => l());
}

/** Light/dark switch. The saved choice is applied before first paint by the script in the root layout. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => null);
  const flip = () => {
    const t = isDark() ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch { /* private mode: the choice lasts for this visit */ }
    listeners.forEach((l) => l());
  };
  return (
    <button type="button" onClick={flip} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-grid size-11 place-items-center rounded-s text-ink hover:bg-paper ${className}`}>
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
}
