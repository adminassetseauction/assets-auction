import { PROPERTY_TYPES, type PublicLot, type SoonLot } from "./types";

/** Filters for the logged-out auction lists (landing page and /browse). */
export interface PublicFilters { city: string; type: string; bands: number[]; closing: string; status: string; bidded: boolean; bhk: string; emdMax: string; area: string[]; facing: string; shastra: string[]; age: string[]; avail: string[]; legal: string[]; feats: string[] }
export const NO_FILTERS: PublicFilters = { city: "", type: "", bands: [], closing: "", status: "", bidded: false, bhk: "", emdMax: "", area: [], facing: "", shastra: [], age: [], avail: [], legal: [], feats: [] };

/** The filters that differ from "no filters", as a readable query string (city=Pune&type=Apartment&bands=3&bands=4) for links to /browse. */
export function filtersToQuery(f: PublicFilters) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (Array.isArray(v)) v.forEach((x) => q.append(k, String(x)));
    else if (v) q.set(k, v === true ? "1" : String(v));
  }
  return q.toString();
}
/** Reads that query string back. Unknown keys and out-of-range budget bars are ignored, so a hand-edited link cannot break the page. */
export function filtersFromQuery(search: string): PublicFilters {
  const q = new URLSearchParams(search), out = { ...NO_FILTERS } as Record<string, unknown>;
  for (const [k, base] of Object.entries(NO_FILTERS)) {
    const all = q.getAll(k);
    if (!all.length) continue;
    out[k] = !Array.isArray(base) ? (typeof base === "boolean" ? all[0] === "1" : all[0])
      : k === "bands" ? all.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < BUDGET_BARS.length) : all;
  }
  return out as unknown as PublicFilters;
}
export const TYPES: readonly string[] = PROPERTY_TYPES;
export const price = (l: PublicLot) => l.highest ?? l.base;
/** The edges of the budget bars in rupees: bar i covers BUDGET[i] up to BUDGET[i + 1] (the last has no limit). */
export const BUDGET = [0, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7, Infinity];
/** What each bar of the budget chart covers, in the order of BUDGET. */
export const BUDGET_BARS = ["Under ₹10 L", "₹10–20 L", "₹20–50 L", "₹50 L–1 Cr", "₹1–2 Cr", "₹2–5 Cr", "₹5 Cr+"];
export const CLOSING = [["", "Any time"], ["24", "Within 24 hours"], ["72", "Within 3 days"], ["168", "Within 7 days"]] as const;
export const BHKS = [["", "Any"], ["1", "1 BHK"], ["2", "2 BHK"], ["3", "3 BHK"], ["4", "4 BHK"]] as const;
export const EMDS = [["", "Any"], ["200000", "Up to ₹2 L"], ["500000", "Up to ₹5 L"], ["1000000", "Up to ₹10 L"], ["2500000", "Up to ₹25 L"]] as const;
export const STATUS = [["", "Any"], ["live", "Live now"], ["upcoming", "Opens soon"], ["soon", "Yet to be scheduled"]] as const;
/** The All-filters tabs that need an auction (price, dates, bids). A yet-to-be-scheduled property has none, so they rule it out. */
export const AUCTION_TABS: readonly string[] = ["budget", "closing", "emd", "bids"];
/** A yet-to-be-scheduled property fits when the status allows it, no auction-only filter is on, and its details match. */
export const soonMatches = (s: SoonLot, f: PublicFilters) => (!f.status || f.status === "soon") && !f.bands.length && !f.closing && !f.emdMax && !f.bidded && detailsMatch(s, f);
export const AREAS = [["", "Any"], ["0-1000", "Under 1,000 sq ft"], ["1000-2000", "1,000 – 2,000 sq ft"], ["2000-3000", "2,000 – 3,000 sq ft"], ["3000-1000000", "3,000 sq ft and above"]] as const;
export const SORTS = [["hot", "Trending"], ["end", "Closing soonest"], ["low", "Price: low to high"], ["high", "Price: high to low"]] as const;

/** Filters that only some types have: bedrooms and facing. Everything else applies to every type. */
export const BY_TYPE: Record<string, { bhk?: boolean; facing?: boolean }> = {
  Apartment: { bhk: true, facing: true },
  "Independent villa": { bhk: true, facing: true },
  "Independent bungalow": { bhk: true, facing: true },
  "Plots": { facing: true },
};

type Details = Pick<PublicLot, "city" | "type" | "title" | "facts" | "amenities">;
export const bhkOf = (l: Pick<PublicLot, "title" | "facts">) => Number(/(\d)\s*BHK/i.exec(l.facts.Configuration ?? l.title)?.[1] ?? 0);
/** Square feet, from whichever area a lot states (the one the admin typed, else carpet or plot area). */
export const areaOf = (l: Pick<PublicLot, "facts">) => Number(/([\d,]+)\s*sq/i.exec(l.facts.Area ?? l.facts["Carpet area"] ?? l.facts["Plot area"] ?? "")?.[1].replace(/,/g, "") ?? 0);

export function matchesFilters(l: PublicLot, f: PublicFilters, now: number) {
  const p = price(l);
  return (!f.bands.length || f.bands.some((i) => p >= BUDGET[i] && p < BUDGET[i + 1])) && (!f.closing || l.end - now <= +f.closing * 3_600_000)
    && (!f.status || (f.status === "live" ? l.start <= now : f.status === "upcoming" && l.start > now)) && (!f.bidded || l.participants > 0) && (!f.emdMax || l.emd <= +f.emdMax)
    && detailsMatch(l, f);
}

/** The property filters (place, type, size, facing, papers, features): the same for auctions and yet-to-be-scheduled properties. */
function detailsMatch(l: Details, f: PublicFilters) {
  const cfg = BY_TYPE[f.type] ?? {}, sq = areaOf(l);
  return (!f.city || l.city === f.city) && (!f.type || l.type === f.type)
    && (!cfg.bhk || !f.bhk || bhkOf(l) === +f.bhk)
    && (!f.area.length || f.area.some((r) => { const [lo, hi] = r.split("-").map(Number); return sq >= lo && sq < hi; }))
    && (!f.shastra.length || f.shastra.includes(l.facts.Shastra)) && (!f.age.length || f.age.includes(l.facts.Age)) && (f.type === "Plots" || !f.avail.length || f.avail.includes(l.facts.Availability)) && (!f.legal.length || f.legal.includes(l.facts.Legal))
    && f.feats.every((x) => l.amenities.includes(x)) && (!cfg.facing || !f.facing || l.facts.Facing === f.facing);
}

export function sortLots(a: PublicLot[], sort: string) {
  return [...a].sort(sort === "low" ? (x, y) => price(x) - price(y) : sort === "high" ? (x, y) => price(y) - price(x) : sort === "end" ? (x, y) => x.end - y.end : (x, y) => y.participants - x.participants || x.end - y.end);
}

/** The number of filters that are switched on and apply to the chosen type. */
export function activeCount(f: PublicFilters) {
  const cfg = BY_TYPE[f.type] ?? {};
  return [f.city, f.bands.length, f.closing, f.status, f.emdMax, cfg.bhk && f.bhk, cfg.facing && f.facing].filter(Boolean).length + f.area.length + f.feats.length + f.shastra.length + f.age.length + f.legal.length + (f.type === "Plots" ? 0 : f.avail.length) + (f.bidded ? 1 : 0);
}

/** Distinct values of a fact among the lots of one type, for the facing dropdown. */
export const factValues = (lots: Pick<PublicLot, "type" | "facts">[], type: string, key: string) => [...new Set(lots.filter((l) => l.type === type).map((l) => l.facts[key]).filter(Boolean))].sort();
