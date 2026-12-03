"use client";
import { useId } from "react";
import { Icon } from "./icons";
import { cn } from "./ui";

/** A dropdown shaped like the site's buttons: a full pill, the same height as the primary button. */
export function PillSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[] }) {
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn("pill-select min-h-11 w-full appearance-none truncate rounded-full border bg-paper pl-5 pr-11 text-sm font-semibold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2", value ? "border-ink" : "border-line-strong")}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted"><Icon name="chevron" className="size-4" /></span>
    </div>
  );
}
