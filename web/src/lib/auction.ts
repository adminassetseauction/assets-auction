import { left, when } from "./format";
import type { Lot, LotStatus } from "./types";

export const lotStatus = (l: Pick<Lot, "start" | "end" | "draft">, now: number): LotStatus =>
  l.draft ? "draft" : now < l.start ? "upcoming" : now < l.end ? "live" : "ended";

/** The lowest bid allowed next: the base price, or the current bid plus one step. */
export const minNextBid = (l: Pick<Lot, "base" | "step">, highest: number | null) =>
  highest == null ? l.base : highest + l.step;

/** A bid above this many times the current price (or the base price) is refused as a likely typing slip. */
export const MAX_JUMP = 10;

/** Why a bid is not allowed, or null if it is. Used by the stepper and by the dummy server. */
export function bidProblem(l: Lot, highest: number | null, amount: number, now: number): string | null {
  if (!Number.isSafeInteger(amount)) return "Enter a whole-rupee amount.";
  if (now < l.start) return "Bidding has not opened yet.";
  if (now >= l.end) return "This auction has closed.";
  const min = minNextBid(l, highest);
  if (amount < min) return `Outbid. The minimum bid is now ₹${min.toLocaleString("en-IN")}.`;
  if (amount > MAX_JUMP * (highest ?? l.base)) return `That bid is more than ${MAX_JUMP} times the current price. Check the amount.`;
  if ((amount - l.base) % l.step !== 0) return `Bids go up in multiples of ₹${l.step.toLocaleString("en-IN")}.`;
  return null;
}

/** A bid in the last extendMin minutes pushes the close out by extendMin minutes, capped at 30 minutes in total. */
export const MAX_EXTENSION_MS = 30 * 60_000;
export function extendedEnd(l: Pick<Lot, "end" | "origEnd" | "extendMin">, at: number): number | null {
  if (!l.extendMin || l.end - at >= l.extendMin * 60_000) return null;
  const next = Math.min(at + l.extendMin * 60_000, l.origEnd + MAX_EXTENSION_MS);
  return next > l.end ? next : null;
}

/** "Closes in 8m 12s", "Opens in 2d 3h", "Closed 13 Oct, 2:04 pm" */
export function timeText(l: Pick<Lot, "start" | "end" | "draft">, now: number): string {
  const st = lotStatus(l, now);
  return st === "draft" ? "Bidding not scheduled" : st === "upcoming" ? `Opens in ${left(l.start - now)}` : st === "live" ? `Closes in ${left(l.end - now)}` : `Closed ${when(l.end)}`;
}

/** Price bands for the quick filters and saved searches. Price is the current bid, or the starting price before any bid. */
export const BANDS = { u50: "Under ₹50 L", "50to1": "₹50 L – ₹1 Cr", o1: "Above ₹1 Cr" } as const;
export type Band = keyof typeof BANDS;
export const inBand = (band: string, price: number) =>
  band === "u50" ? price < 50e5 : band === "50to1" ? price >= 50e5 && price <= 1e7 : band === "o1" ? price > 1e7 : true;
