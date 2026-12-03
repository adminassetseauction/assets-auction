"use client";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { BUDGET, BUDGET_BARS, NO_FILTERS, TYPES, filtersToQuery, price, type PublicFilters } from "@/lib/public-filters";
import type { PublicLot } from "@/lib/types";
import { PublicLotCard } from "./lots";
import { cn } from "./ui";

/** The width of one card in a rail. */
export const CARD = "w-[82%] shrink-0 snap-start sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)]";

/** Smaller cards for the tabbed blocks: five across on a wide screen. */
const SMALL = "w-[58%] shrink-0 snap-start sm:w-[calc(33.333%-14px)] lg:w-[calc(20%-16px)]";

/** Cards in one row that scrolls sideways: swipe, or hover for arrows. */
export function Rail({ label, children }: { label: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const slide = (d: number) => track.current?.scrollBy({ left: d * (track.current.clientWidth * 0.9), behavior: "smooth" });
  return (
    <div className="group/rail relative md:px-14">
      <div ref={track} tabIndex={0} aria-label={label} className="-mx-1 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{children}</div>
      {(["Previous", "Next"] as const).map((d, i) => (
        <div key={d} className={cn("pointer-events-none absolute inset-y-0 z-10 hidden w-12 items-center opacity-0 transition-opacity group-hover/rail:opacity-100 focus-within:opacity-100 md:flex", i ? "right-0 justify-end" : "left-0 justify-start")}>
          <button type="button" aria-label={`${d} auctions`} onClick={() => slide(i ? 1 : -1)} className="pointer-events-auto grid size-10 place-items-center rounded-full bg-ink text-on-ink">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px] fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={i ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} /></svg>
          </button>
        </div>
      ))}
    </div>
  );
}

/** A tab: the lots it starts from, sub-filters that narrow them (each with the filters /browse should open with), and where "all" leads. */
export interface Tab { label: string; pool: PublicLot[]; subs: [label: string, keep: (l: PublicLot) => boolean, filters: Partial<PublicFilters>][]; base: Partial<PublicFilters>; all: string }

const typeSubs: Tab["subs"] = TYPES.map((t) => [t, (l) => l.type === t, { type: t }]);

/** "Find your auction": the same lots cut by budget, property type or city. */
export const findTabs = (lots: PublicLot[]): Tab[] => [
  { label: "By budget", pool: lots, base: {}, all: "All auctions", subs: BUDGET_BARS.map((b, i) => [b, (l) => price(l) >= BUDGET[i] && price(l) < BUDGET[i + 1], { bands: [i] }]) },
  { label: "By property type", pool: lots, base: {}, all: "All auctions", subs: typeSubs },
  { label: "By city", pool: lots, base: {}, all: "All auctions", subs: [...new Set(lots.map((l) => l.city))].sort().map((c) => [c, (l) => l.city === c, { city: c }]) },
];

/** "Auctions worth watching": what a bidder acts on first. */
export const watchTabs = (lots: PublicLot[], now: number): Tab[] => {
  const live = lots.filter((l) => l.start <= now);
  return [
    { label: "Closing in 24 hours", pool: live.filter((l) => l.end - now <= 864e5).sort((a, b) => a.end - b.end), base: { closing: "24" }, all: "All auctions closing in 24 hours", subs: typeSubs },
    { label: "Most bids", pool: live.filter((l) => l.participants > 0).sort((a, b) => b.participants - a.participants), base: { bidded: true }, all: "All auctions with bids", subs: typeSubs },
    { label: "No bids yet", pool: live.filter((l) => !l.participants), base: { status: "live" }, all: "All live auctions", subs: typeSubs },
    { label: "Opening soon", pool: lots.filter((l) => l.start > now).sort((a, b) => a.start - b.start), base: { status: "upcoming" }, all: "All auctions opening soon", subs: typeSubs },
  ];
};

/** Tabs choose what to cut by, the chips under them narrow it, the rail shows the lots, and the link opens /browse with the same choice. */
export function LotTabs({ tabs, now, title, onOpen }: { tabs: Tab[]; now: number; title: string; onOpen?: (f: Partial<PublicFilters>) => void }) {
  const [t, setT] = useState(0), [s, setS] = useState(-1);
  const shownTabs = tabs.filter((x) => x.pool.length); // tabs and chips with nothing in them are left out
  const tab = shownTabs[t] ?? shownTabs[0], subs = tab.subs.filter(([, keep]) => tab.pool.some(keep)), sub = subs[s];
  const list = sub ? tab.pool.filter(sub[1]) : tab.pool;
  const picked = { ...tab.base, ...sub?.[2] }, href = `/browse?${filtersToQuery({ ...NO_FILTERS, ...picked })}`;
  const more = `${sub ? `All ${sub[0]} auctions` : tab.all} →`;
  const pill = (on: boolean) => cn("min-h-10 shrink-0 rounded-full border-[1.5px] px-4 text-sm font-semibold transition", on ? "border-live bg-live text-on-live" : "border-line-strong bg-sheet hover:border-ink");
  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4">
      <div role="tablist" aria-label={title} className="-mx-1 flex gap-2 overflow-x-auto px-1 [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden">
        {shownTabs.map((x, i) => <button key={x.label} type="button" role="tab" aria-selected={x === tab} onClick={() => { setT(i); setS(-1); }} className={cn("min-h-11 shrink-0 rounded-full border px-5 text-sm font-semibold transition", i === t ? "border-ink bg-ink text-on-ink" : "border-line-strong bg-sheet hover:border-ink")}>{x.label}</button>)}
      </div>
      <div role="group" aria-label={`${tab.label} options`} className="flex gap-2 overflow-x-auto rounded-m bg-leaf-soft p-3 [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden">
        <button type="button" aria-pressed={s < 0} onClick={() => setS(-1)} className={pill(s < 0)}>All <i className="ml-1 text-xs not-italic opacity-70">{tab.pool.length}</i></button>
        {subs.map(([label, keep], i) => <button key={label} type="button" aria-pressed={s === i} onClick={() => setS(s === i ? -1 : i)} className={pill(s === i)}>{label} <i className="ml-1 text-xs not-italic opacity-70">{tab.pool.filter(keep).length}</i></button>)}
      </div>
      {list.length
        ? <Rail label={`${tab.label}, scroll sideways`}>{list.slice(0, 12).map((l) => <PublicLotCard key={l.id} lot={l} now={now} compact className={SMALL} />)}</Rail>
        : <p className="py-6 text-muted">No auctions match. Clear a sub-filter.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span key={list.length} className="text-muted" aria-live="polite"><b className="tabular-nums text-ink">{list.length}</b> {list.length === 1 ? "auction" : "auctions"}</span>
        {onOpen ? <button key={more} type="button" onClick={() => onOpen(picked)} className="font-semibold text-live">{more}</button> : <Link key={more} href={href} className="font-semibold text-live">{more}</Link>}
      </div>
    </div>
  );
}
