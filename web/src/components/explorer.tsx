"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PillSelect } from "@/components/filter-bar";
import { FilterPanel } from "@/components/filter-panel";
import { FilterSelect } from "@/components/filters";
import { PublicLotCard, SoonCard } from "@/components/lots";
import { Button, EmptyState, cn } from "@/components/ui";
import { useNow } from "@/lib/clock";
import { useSoonLots } from "@/lib/queries";
import { AREAS, BUDGET_BARS, CLOSING, EMDS, NO_FILTERS, SORTS, STATUS, activeCount, matchesFilters, soonMatches, sortLots, type PublicFilters } from "@/lib/public-filters";
import type { PublicLot } from "@/lib/types";

const PAGE = 9;
const label = (arr: readonly (readonly [string, string])[], v: string) => arr.find((x) => x[0] === v)?.[1] ?? v;

/** The filters that are on, each as a chip label and the change that switches it off. */
export function filterChips(f: PublicFilters, patch: (p: Partial<PublicFilters>) => void): [string, () => void][] {
  return [
    ...(f.type ? [[f.type, () => patch({ type: "", bhk: "", facing: "", feats: [] })] as [string, () => void]] : []),
    ...(f.city ? [[f.city, () => patch({ city: "" })] as [string, () => void]] : []),
    ...f.bands.map((i) => [BUDGET_BARS[i], () => patch({ bands: f.bands.filter((x) => x !== i) })] as [string, () => void]),
    ...(f.closing ? [[label(CLOSING, f.closing), () => patch({ closing: "" })] as [string, () => void]] : []),
    ...(f.status ? [[label(STATUS, f.status), () => patch({ status: "" })] as [string, () => void]] : []),
    ...(f.bidded ? [["Has bids", () => patch({ bidded: false })] as [string, () => void]] : []),
    ...(f.bhk ? [[`${f.bhk} BHK`, () => patch({ bhk: "" })] as [string, () => void]] : []),
    ...(f.emdMax ? [[label(EMDS, f.emdMax), () => patch({ emdMax: "" })] as [string, () => void]] : []),
    ...f.area.map((a) => [label(AREAS, a), () => patch({ area: f.area.filter((x) => x !== a) })] as [string, () => void]),
    ...(f.facing ? [[`${f.facing} facing`, () => patch({ facing: "" })] as [string, () => void]] : []),
    ...(["shastra", "age", "avail", "legal"] as const).flatMap((k) => f[k].map((v) => [v, () => patch({ [k]: f[k].filter((y) => y !== v) })] as [string, () => void])),
    ...f.feats.map((x) => [x, () => patch({ feats: f.feats.filter((y) => y !== x) })] as [string, () => void]),
  ];
}

/** The full auction list: filters in a sidebar, sort and applied-filter chips above the cards. The caller owns the filters, so a page can set them from elsewhere. */
export function Explorer({ lots, isError, refetch, f, setF, withSoon }: { lots?: PublicLot[]; isError: boolean; refetch: () => void; f: PublicFilters; setF: (u: PublicFilters | ((o: PublicFilters) => PublicFilters)) => void; withSoon?: boolean }) {
  const now = useNow();
  const [sort, setSort] = useState("hot"), [shown, setShown] = useState(PAGE), [panel, setPanel] = useState(false);
  const patch = (p: Partial<PublicFilters>) => { setF((o) => ({ ...o, ...p })); setShown(PAGE); };
  const { data: soonAll } = useSoonLots();
  const cities = useMemo(() => [...new Set([...(lots ?? []), ...(withSoon ? soonAll ?? [] : [])].map((l) => l.city))].sort(), [lots, soonAll, withSoon]);
  const auctions = useMemo(() => sortLots((lots ?? []).filter((l) => matchesFilters(l, f, now)), sort), [lots, f, sort, now]);
  // one list of properties: auctions first (in the chosen order), then the ones whose auction is not scheduled yet
  const list = useMemo(() => [
    ...(sort === "new" ? [...auctions].sort((a, b) => b.start - a.start) : auctions).map((l) => <PublicLotCard key={l.id} lot={l} now={now} compact />),
    ...(withSoon ? (soonAll ?? []).filter((s) => soonMatches(s, f)) : []).map((l) => <SoonCard key={l.id} lot={l} compact />),
  ], [auctions, soonAll, withSoon, f, sort, now]);
  const noun = withSoon ? ["property", "properties"] : ["auction", "auctions"], count = (n: number) => `${n} ${noun[n === 1 ? 0 : 1]}`;
  const chips = filterChips(f, patch);
  const clear = () => { setF(NO_FILTERS); setShown(PAGE); };
  const login = "/login?next=%2F";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <aside aria-label="Filters" className={cn("grid gap-5 rounded-[20px] border border-line bg-sheet p-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto", !panel && "hidden lg:grid")}>
        <PillSelect label="City" value={f.city} onChange={(v) => patch({ city: v })} options={[["", "All cities"], ...cities.map((c) => [c, c] as const)]} />
        <FilterPanel f={f} patch={patch} lots={lots ?? []} soon={withSoon ? soonAll : []} />
      </aside>
      <div className="grid min-w-0 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span key={`${list.length}|${!!lots}`} className="font-semibold" aria-live="polite">{!lots ? "" : withSoon ? count(list.length) : `${count(list.length)} open`}</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" className="lg:hidden" aria-expanded={panel} onClick={() => setPanel(!panel)}>Filters{activeCount(f) > 0 ? ` · ${activeCount(f)}` : ""}</Button>
            <FilterSelect className="w-52" label="Sort" value={sort} onChange={setSort} options={[...SORTS, ["new", "Newly listed"]]} />
          </div>
        </div>
        {chips.length > 0 && <div className="flex flex-wrap gap-1.5">{chips.map(([t, off]) => <button key={t} type="button" onClick={off} className="rounded-full border border-live bg-leaf-soft px-3 py-1 text-sm font-semibold text-live">{t} ✕</button>)}</div>}

        {isError ? <EmptyState title="Auctions did not load" action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}>Check your connection and try again.</EmptyState>
          : !lots ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} aria-label="Loading auctions" className="h-72 animate-pulse rounded-m border border-line bg-sheet" />)}</div>
          : !list.length ? <EmptyState title={`No ${noun[1]} match`} action={<Button variant="secondary" onClick={clear}>Clear all filters</Button>}>Loosen a filter, or see everything.</EmptyState>
          : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.slice(0, shown)}</div>}

        {lots && list.length > 0 && (
          <div className="grid justify-items-center gap-2 pt-2 text-sm text-muted">
            {list.length > shown
              ? <><Button onClick={() => setShown(shown + PAGE)}>Show more</Button><span key={`${shown}|${list.length}`}>Showing {shown} of {list.length}</span></>
              : <span>That is every public {withSoon ? "property" : "open auction"}. <Link href={login} className="font-semibold">Log in</Link> to see invited ones.</span>}
          </div>
        )}
      </div>
    </div>
  );
}
