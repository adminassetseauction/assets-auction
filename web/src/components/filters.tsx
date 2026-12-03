"use client";
import { useId, useState } from "react";
import { Icon } from "./icons";
import { inputClass } from "./forms";
import { Modal } from "./modal";
import { cn } from "./ui";

/** A labelled search box. The label is for screen readers; the placeholder says what can be searched. */
export function SearchBox({ value, onChange, label, placeholder, className }: { value: string; onChange: (v: string) => void; label: string; placeholder: string; className?: string }) {
  const id = useId();
  return (
    <div className={cn("relative min-w-full flex-1 lg:min-w-[220px]", className)}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <span className="pointer-events-none absolute left-3 top-3 text-muted"><Icon name="search" /></span>
      <input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(inputClass, "pl-10")} />
    </div>
  );
}

/**
 * A dropdown filter whose first option is "everything". A filter that is on gets a dark border and bold text, so you can see what is
 * narrowing the list. On phones it is a pill that opens a sheet of choices, like the public pages; on desktop a native select.
 */
export function FilterSelect({ value, onChange, label, options, className = "min-w-40" }: { value: string; onChange: (v: string) => void; label: string; options: readonly (readonly [string, string])[]; className?: string }) {
  const id = useId(), [open, setOpen] = useState(false);
  const on = value !== options[0][0], shown = options.find(([v]) => v === value)?.[1] ?? options[0][1];
  return (
    <div className={cn("relative max-lg:w-auto max-lg:min-w-0", className)}>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${label}: ${shown}`} className={cn("flex min-h-9 w-full items-center justify-between gap-1.5 rounded-full border px-3.5 text-sm lg:hidden", on ? "border-live bg-leaf-soft font-semibold text-live" : "border-line-strong")}>
        <span className="truncate">{shown}</span><Icon name="chevron" className="size-3.5 shrink-0" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={label} place="bottom">
        <div role="radiogroup" aria-label={label} className="-mx-6 -mb-6">{options.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => { onChange(v); setOpen(false); }} className={cn("flex min-h-12 w-full items-center justify-between border-t border-line px-6 py-3 text-left", value === v && "font-semibold text-live")}>{l}{value === v && <Icon name="check" />}</button>
        ))}</div>
      </Modal>
      {/* desktop: a native select, in its own box because the input styles set their own display */}
      <div className="relative hidden lg:block">
        <label htmlFor={id} className="sr-only">{label}</label>
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputClass, "pill-select appearance-none truncate pr-9", on && "border-ink font-semibold")}>
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="pointer-events-none absolute right-3 top-3.5 text-muted"><Icon name="chevron" className="size-4" /></span>
      </div>
    </div>
  );
}

/** A filter dropdown with its name shown above it, for panels where several "Any" boxes sit together. */
export function LabelledSelect(props: React.ComponentProps<typeof FilterSelect>) {
  return <div className="grid gap-1"><span className="text-xs font-medium text-muted" aria-hidden="true">{props.label}</span><FilterSelect {...props} /></div>;
}

/** Search and filters in one row above a list. */
export const Toolbar = ({ children }: { children: React.ReactNode }) => <div role="search" className="mb-3 flex flex-wrap gap-2 lg:mb-4 lg:gap-3">{children}</div>;

/** Case-insensitive "does any of these fields contain the search text". */
export const matches = (q: string, ...fields: (string | number | null | undefined)[]) => {
  const t = q.trim().toLowerCase();
  return !t || fields.some((f) => String(f ?? "").toLowerCase().includes(t));
};
