"use client";
import { useCallback, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useHash } from "./shell";
import { cn } from "./ui";

export interface TabDef { key: string; label: ReactNode }

/** The current tab lives in the URL hash, so a tab can be linked to and the header's active link follows it. */
export function useHashTab(keys: string[], fallback: string): [string, (k: string) => void] {
  const hash = useHash().slice(1);
  const value = keys.includes(hash) ? hash : fallback;
  const set = useCallback((k: string) => {
    history.replaceState(null, "", k === fallback ? location.pathname : `#${k}`);
    dispatchEvent(new HashChangeEvent("hashchange"));
  }, [fallback]);
  return [value, set];
}

/** Accessible tabs: roving focus, arrow keys, Home and End. Render the panel with id `panel-${value}`. */
export function Tabs({ tabs, value, onChange, label }: { tabs: TabDef[]; value: string; onChange: (k: string) => void; label: string }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKey = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.key === value);
    const to = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(tabs[to].key);
    refs.current[tabs[to].key]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className="-mx-4 flex gap-x-1 overflow-x-auto border-b border-line px-4 [scrollbar-width:none] md:-mx-8 md:px-8 lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden">
      {tabs.map((t) => (
        <button key={t.key} ref={(el) => { refs.current[t.key] = el; }} role="tab" id={`tab-${t.key}`} aria-selected={value === t.key} aria-controls={`panel-${t.key}`} tabIndex={value === t.key ? 0 : -1}
          onClick={() => onChange(t.key)}
          className={cn("-mb-px min-h-11 whitespace-nowrap border-b-2 px-3.5 text-sm font-medium", value === t.key ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const TabPanel = ({ id, children }: { id: string; children: ReactNode }) => (
  <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} tabIndex={0} className="pt-4 focus-visible:outline-offset-4 lg:pt-6">{children}</div>
);

export const Count = ({ n }: { n: number }) => (n > 0 ? <span className="ml-1.5 rounded-full bg-live px-2 py-px text-xs text-on-live">{n}</span> : null);
