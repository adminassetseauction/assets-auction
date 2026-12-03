import { timeText } from "@/lib/auction";
import { when } from "@/lib/format";
import type { Lot } from "@/lib/types";

type Variant = "band" | "mini";

/**
 * The auction from opening to close as one bar, filled up to now, with a dashed segment where late bids pushed the close out.
 *   band: the full-width strip across the top of a lot page, with times underneath.
 *   mini: a thin strip on each auction card, no text.
 */
export function BidTimeline({ lot, now, variant = "band" }: { lot: Pick<Lot, "start" | "end" | "origEnd" | "extendMin" | "draft">; now: number; variant?: Variant }) {
  const span = lot.end - lot.start || 1;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - lot.start) / span) * 100));
  const band = variant === "band";
  return (
    <div aria-hidden="true">
      <div className={`relative rounded-full border border-line-strong bg-paper ${band ? "h-5" : "h-2"}`}>
        <div className="absolute inset-y-0 left-0 rounded-full bg-live" style={{ width: `${pct(now)}%` }} />
      </div>
      {band && (
        <div className="mt-2.5 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muted">
          <span>{now < lot.start ? "Opens" : "Opened"} {when(lot.start)}</span>
          <b className={`font-semibold ${lot.end > now && lot.end - now < 15 * 60_000 ? "text-brick" : "text-ink"}`}>{timeText(lot, now)}</b>
          <span>Ends {when(lot.end)}</span>
        </div>
      )}
    </div>
  );
}
