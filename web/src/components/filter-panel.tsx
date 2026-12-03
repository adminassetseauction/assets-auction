"use client";
import { useState, type ReactNode } from "react";
import { useNow } from "@/lib/clock";
import { AREAS, BHKS, BUDGET, BUDGET_BARS, BY_TYPE, CLOSING, EMDS, NO_FILTERS, SORTS, STATUS, TYPES, factValues, matchesFilters, type PublicFilters } from "@/lib/public-filters";
import { FACT_OPTIONS, FEATURES, legalFor, type PropertyType, type PublicLot, type SoonLot } from "@/lib/types";
import { cn } from "./ui";
import { TypeName } from "./lang-toggle";

/** Line icons for the property types, as SVG path data on a 24px grid. */
export const ICONS: Record<string, string> = {
  Apartment: "M4 21V6l8-3 8 3v15M9 21v-5h6v5M8 9h2M14 9h2M8 13h2M14 13h2",
  "Independent bungalow": "M3 11l9-7 9 7M5 10v11h14V10M10 21v-6h4v6",
  "Independent villa": "M2 12l7-6 7 6M4 11v10h10V11M8 21v-5h2v5M16 21V12l3-2 3 2v9zM4 21h18",
  "Plots": "M3 18l5-9 4 6 3-4 6 7zM3 21h18",
};

function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className="grid content-start gap-2.5"><div className="flex items-baseline justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-[.12em] text-muted">{label}</span>{hint && <span className="text-sm font-medium text-live">{hint}</span>}</div>{children}</div>;
}

export function Pills({ value, options, onPick }: { value: string; options: readonly (readonly [string, string])[]; onPick: (v: string) => void }) {
  return <div className="flex flex-wrap gap-2">{options.map(([v, l]) => (
    <button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(v)} className={cn("min-h-10 rounded-full border-[1.5px] px-4 text-sm font-semibold transition", value === v ? "border-live bg-live text-on-cta" : "border-line bg-paper hover:border-line-strong")}>{l}</button>
  ))}</div>;
}

/** Chips that each switch on or off, so several can be chosen. */
export function MultiPills({ value, options, onChange }: { value: string[]; options: readonly string[]; onChange: (v: string[]) => void }) {
  return <div className="flex flex-wrap gap-2">{options.map((v) => (
    <button key={v} type="button" aria-pressed={value.includes(v)} onClick={() => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])} className={cn("min-h-10 rounded-full border-[1.5px] px-4 text-sm font-semibold transition", value.includes(v) ? "border-live bg-live text-on-cta" : "border-line bg-paper hover:border-line-strong")}>{v}</button>
  ))}</div>;
}

/** The groups a chip can open on its own. */
export const FILTER_GROUPS = { bhk: "Bedrooms", features: "Features", budget: "Budget", area: "Area", shastra: "Shastra", age: "Property age", avail: "Possession status", legal: "Legal documents" } as const;
export type FilterKey = keyof typeof FILTER_GROUPS;
export type FilterGroup = FilterKey | "type" | "all";

/**
 * The filters for the logged-out lists, shown in the page and never in a popup: type tiles, the features of the chosen type, budget
 * (a slider over a bar chart of where the lots are), area, shastra, age, availability, legal status, closing time, and the rarer ones
 * under "More filters". Changes apply at once. `only` shows a single group, for the chip row on the landing page.
 */
export function FilterPanel({ f, patch, lots, soon = [], sort, setSort, only = "all", wide }: {
  f: PublicFilters; patch: (p: Partial<PublicFilters>) => void; lots: PublicLot[]; soon?: SoonLot[]; sort?: string; setSort?: (v: string) => void; only?: FilterGroup; wide?: boolean;
}) {
  const [more, setMore] = useState(false);
  const cfg = BY_TYPE[f.type] ?? {};
  const top = BUDGET_BARS.length;
  // The bars count the lots that pass every other filter, so the chart shows where the matching lots are priced.
  const now = useNow(); // 0 until the clock is ready, when every lot is counted
  const others = now ? lots.filter((l) => matchesFilters(l, { ...f, bands: [] }, now)) : lots;
  const bars = Array.from({ length: top }, (_, i) => others.filter((l) => (l.highest ?? l.base) >= BUDGET[i] && (l.highest ?? l.base) < BUDGET[i + 1]).length), peak = Math.max(1, ...bars);
  const toggleBar = (i: number) => patch({ bands: f.bands.includes(i) ? f.bands.filter((x) => x !== i) : [...f.bands, i].sort((a, b) => a - b) });
  const budgetText = f.bands.length ? f.bands.map((i) => BUDGET_BARS[i]).join(", ") : "Any budget";
  const pickType = (t: string) => patch({ type: f.type === t ? "" : t, bhk: "", facing: "", feats: [], legal: [], avail: [] });
  const tick = (x: string) => {
    const feats = f.feats.includes(x) ? f.feats.filter((y) => y !== x) : [...f.feats, x];
    // a legal choice the new features rule out is dropped
    patch({ feats, legal: f.type ? f.legal.filter((x) => legalFor(f.type as PropertyType, feats).includes(x)) : f.legal });
  };
  const show = (g: FilterGroup) => only === "all" || only === g;

  return (
    <div className={cn("grid gap-6", wide && only === "all" && "md:grid-cols-2")}>
      {show("type") && (
        <Group label="What are you looking for">
          <div className={cn("grid grid-cols-2 gap-2.5", wide && "sm:grid-cols-4")}>
            {TYPES.map((t) => (
              <button key={t} type="button" aria-pressed={f.type === t} onClick={() => pickType(t)}
                className={cn("grid justify-items-center gap-1.5 rounded-2xl border-[1.5px] px-2 pb-2.5 pt-3.5 text-center text-sm font-semibold transition", f.type === t ? "border-live bg-leaf-soft" : "border-line bg-paper hover:border-line-strong")}>
                <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-8 fill-none stroke-current", f.type === t ? "text-live" : "text-muted")} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t]} /></svg>
                <TypeName t={t} />
                <small className="font-medium text-muted">{[...lots, ...soon].filter((l) => l.type === t).length} listed</small>
              </button>
            ))}
          </div>
        </Group>
      )}

      {show("features") && (
        <Group label={f.type ? `${f.type} features` : "Features"}>
          {f.type ? (
            <div className="flex flex-wrap gap-2">{FEATURES[f.type as PropertyType].map((x) => (
              <button key={x} type="button" aria-pressed={f.feats.includes(x)} onClick={() => tick(x)} className={cn("min-h-10 rounded-full border-[1.5px] px-4 text-sm font-semibold transition", f.feats.includes(x) ? "border-live bg-live text-on-cta" : "border-line bg-paper hover:border-line-strong")}>{x}</button>
            ))}</div>
          ) : <p className="text-sm text-muted">Choose a property type to filter by its features.</p>}
        </Group>
      )}

      {show("bhk") && cfg.bhk && <Group label="Bedrooms"><Pills value={f.bhk} options={BHKS} onPick={(v) => patch({ bhk: v })} /></Group>}

      {show("budget") && (
        <Group label="Budget" hint={budgetText}>
          <div className="@container flex h-[68px] items-end gap-1">
            {bars.map((n, i) => (
              <button key={i} type="button" aria-pressed={f.bands.includes(i)} aria-label={`${BUDGET_BARS[i]}: ${n} ${n === 1 ? "property" : "properties"}`} onClick={() => toggleBar(i)} className="group/bar relative flex h-full flex-1 cursor-pointer flex-col justify-end gap-1 rounded-t">
                <span aria-hidden="true" className={cn("hidden truncate text-center text-[11px] leading-none @lg:block", f.bands.includes(i) ? "font-semibold text-live" : "text-muted")}>{BUDGET_BARS[i]}</span>
                <i className={cn("block w-full rounded-t transition-all group-hover/bar:bg-live/80", !f.bands.length ? "bg-live/55" : f.bands.includes(i) ? "bg-live" : "bg-line")} style={{ height: `${Math.max(8, (n / peak) * 46)}px` }} />
                <span role="tooltip" className={cn("pointer-events-none absolute bottom-full z-10 mb-1 w-max rounded-s bg-ink px-2.5 py-1 text-xs font-semibold text-on-ink opacity-0 shadow-pop transition-opacity group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100", i === 0 ? "left-0" : i === top - 1 ? "right-0" : "left-1/2 -translate-x-1/2")}>
                  {BUDGET_BARS[i]} · {n} {n === 1 ? "property" : "properties"}
                </span>
              </button>
            ))}
          </div>
        </Group>
      )}

      {show("area") && <Group label="Area, sq ft"><div className="flex flex-wrap gap-2">{AREAS.filter(([v]) => v).map(([v, l]) => (
        <button key={v} type="button" aria-pressed={f.area.includes(v)} onClick={() => patch({ area: f.area.includes(v) ? f.area.filter((x) => x !== v) : [...f.area, v] })} className={cn("min-h-10 rounded-full border-[1.5px] px-4 text-sm font-semibold transition", f.area.includes(v) ? "border-live bg-live text-on-cta" : "border-line bg-paper hover:border-line-strong")}>{l}</button>
      ))}</div></Group>}
      {show("shastra") && <Group label="Shastra"><MultiPills value={f.shastra} options={FACT_OPTIONS.Shastra} onChange={(v) => patch({ shastra: v })} /></Group>}
      {show("age") && <Group label="Age"><MultiPills value={f.age} options={FACT_OPTIONS.Age} onChange={(v) => patch({ age: v })} /></Group>}
      {show("avail") && f.type !== "Plots" && <Group label="Availability"><MultiPills value={f.avail} options={FACT_OPTIONS.Availability} onChange={(v) => patch({ avail: v })} /></Group>}
      {show("legal") && <Group label="Legal"><MultiPills value={f.legal} options={f.type ? legalFor(f.type as PropertyType, f.feats) : FACT_OPTIONS.Legal} onChange={(v) => patch({ legal: v })} /></Group>}

      {only === "all" && (
        <>
          <Group label="Closing"><Pills value={f.closing} options={CLOSING} onPick={(v) => patch({ closing: v })} /></Group>
          <div className="border-t border-line pt-4 md:col-span-full">
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex w-full items-center justify-between font-bold">More filters<span aria-hidden="true">{more ? "−" : "+"}</span></button>
            {more && (
              <div className="mt-4 grid gap-6 md:grid-cols-2">
                {cfg.facing && <Group label="Facing"><Pills value={f.facing} options={[["", "Any"], ...factValues(lots, f.type, "Facing").map((v) => [v, v] as const)]} onPick={(v) => patch({ facing: v })} /></Group>}
                <Group label="Earnest money"><Pills value={f.emdMax} options={EMDS} onPick={(v) => patch({ emdMax: v })} /></Group>
                <Group label="Status"><Pills value={f.status} options={STATUS} onPick={(v) => patch({ status: v })} /></Group>
                {setSort && <Group label="Sort by"><Pills value={sort ?? "hot"} options={SORTS} onPick={setSort} /></Group>}
                <button type="button" role="switch" aria-checked={f.bidded} onClick={() => patch({ bidded: !f.bidded })} className="flex min-h-11 w-full items-center justify-between font-semibold">
                  Only lots that already have bids
                  <i className={cn("relative h-7 w-[46px] rounded-full transition-colors", f.bidded ? "bg-live" : "bg-line-strong")}><b className={cn("absolute left-[3px] top-[3px] size-[22px] rounded-full bg-white transition-transform", f.bidded && "translate-x-[18px]")} /></i>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Every filter off, keeping the chosen city. */
export const clearFilters = (f: PublicFilters): PublicFilters => ({ ...NO_FILTERS, city: f.city });
