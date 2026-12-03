"use client";
import Link from "next/link";
import { lotStatus, timeText } from "@/lib/auction";
import { inr, inrShort, left } from "@/lib/format";
import { useSoonLots } from "@/lib/queries";
import type { LotSummary, PublicLot, SoonLot } from "@/lib/types";
import { LotImage } from "./art";
import { TypeName } from "./lang-toggle";
import { Icon } from "./icons";
import { BidTimeline } from "./timeline";
import { StatusBadge, cn } from "./ui";

const LABEL = { draft: "Draft", live: "Live", upcoming: "Upcoming", ended: "Closed" } as const;

/** Public listings carry no badge. Private ones say so: "By invitation" to a bidder, "Private, 3 bidders" to the admin. */
export function AccessBadge({ lot }: { lot: Pick<LotSummary, "visibility" | "invited"> }) {
  if (lot.visibility !== "private") return null;
  return <StatusBadge kind="warn">{lot.invited.length ? `Private, ${lot.invited.length} ${lot.invited.length === 1 ? "bidder" : "bidders"}` : "By invitation"}</StatusBadge>;
}

/** Sample listings carry a badge so nobody mistakes them for real properties. */
export const DemoBadge = ({ lot }: { lot: Pick<LotSummary, "demo" | "hidden"> }) => (lot.demo ? <StatusBadge kind="warn">{lot.hidden ? "Demo, hidden" : "Demo"}</StatusBadge> : null);

export function LotStatusBadge({ lot, now }: { lot: Pick<LotSummary, "start" | "end" | "draft" | "announced">; now: number }) {
  if (lot.draft && lot.announced) return <StatusBadge kind="upcoming">Yet to be scheduled</StatusBadge>;
  const s = lotStatus(lot, now);
  return <StatusBadge kind={s === "draft" ? "warn" : s}>{LABEL[s]}</StatusBadge>;
}

/** One auction on the list. The title is the (stretched) link; the heart sits above it. */
export function LotCard({ lot, now, meId }: { lot: LotSummary; now: number; meId?: string }) {
  const st = lotStatus(lot, now), urgent = st === "live" && lot.end - now < 15 * 60_000, leading = lot.leaderId === meId;
  return (
    <article className="relative grid grid-rows-[auto_1fr] overflow-hidden rounded-m border border-line bg-sheet transition hover:-translate-y-0.5 hover:border-line-strong">
      <LotImage lot={lot} className="aspect-[16/9] w-full !rounded-none lg:aspect-[4/3]" />
      <div className="grid content-start gap-2.5 p-3 md:p-5 lg:gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted"><LotStatusBadge lot={lot} now={now} /><DemoBadge lot={lot} /><span><TypeName t={lot.type} /></span><AccessBadge lot={lot} /></div>
        <h2 className="text-[17px] lg:text-xl"><Link href={`/auctions/${lot.id}`} className="no-underline after:absolute after:inset-0 after:content-['']">{lot.title}</Link></h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
          <span>{[lot.city, lot.state].filter(Boolean).join(", ")}</span>
          {(lot.facts.Area || lot.facts["Carpet area"] || lot.facts["Plot area"]) && <span>{lot.facts.Area || lot.facts["Carpet area"] || lot.facts["Plot area"]}</span>}
          {lot.facts.Configuration && <span>{lot.facts.Configuration}</span>}
        </div>
        <dl className="grid grid-cols-2 justify-start gap-x-6 gap-y-1">
          <div><dt className="text-xs text-muted">Starting price</dt><dd className="font-display text-lg lg:text-xl">{inrShort(lot.base)}</dd></div>
          <div><dt className="text-xs text-muted">{lot.highest ? "Current bid" : "No bids yet"}</dt><dd className="font-display text-lg lg:text-xl">{lot.highest ? inrShort(lot.highest) : "—"}</dd></div>
        </dl>
        <BidTimeline variant="mini" lot={lot} now={now} />
        <div className={cn("flex flex-wrap items-center gap-x-2 text-sm", urgent && "font-semibold text-brick")}>
          <Icon name="clock" className="size-4" />{timeText(lot, now)}
          {leading && st === "live" && <StatusBadge kind="ok">You lead</StatusBadge>}
          {leading && st === "ended" && <StatusBadge kind="ok">You won</StatusBadge>}
        </div>
      </div>
    </article>
  );
}

export function LotCardSkeleton() {
  return <article className="h-[380px] animate-pulse rounded-m border border-line bg-sheet" aria-hidden="true" />;
}

export const priceLine = (l: Pick<LotSummary, "highest" | "base">) => inr(l.highest ?? l.base);

/** A listing announced before its auction is set. Opens its own page, which has no price or date yet. */
export function SoonCard({ lot: l, className, compact }: { lot: SoonLot; className?: string; compact?: boolean }) {
  return (
    <Link href={`/upcoming/${l.id}`} className={cn("flex min-w-0 flex-col overflow-hidden rounded-m border border-line bg-sheet text-ink no-underline transition hover:border-line-strong", className)}>
      <LotImage lot={l} className={cn("w-full !rounded-none", compact ? "aspect-[2/1]" : "aspect-[16/9]")} />
      <div className="grid grid-cols-[minmax(0,1fr)] justify-items-start gap-1.5 p-3">
        <p className="w-full truncate text-xs font-semibold uppercase tracking-wider text-muted">{l.city} · <TypeName t={l.type} /></p>
        <h3 className="line-clamp-2 text-base">{l.title}</h3>
        {/* Google's Tamil for this is one word wider than a phone card, so Tamil pages get shorter wording of our own. */}
        <span className="max-w-full [&>*]:whitespace-normal"><StatusBadge kind="upcoming"><span>Yet to be scheduled</span></StatusBadge></span>
      </div>
    </Link>
  );
}

/** The block under an auction list: announced listings in the chosen city and type. Nothing to show, nothing drawn. */
export function SoonSection({ city = "", type = "" }: { city?: string; type?: string }) {
  const { data } = useSoonLots();
  const list = (data ?? []).filter((l) => (!city || l.city === city) && (!type || l.type === type));
  if (!list.length) return null;
  return (
    <section aria-label="Yet to be scheduled" className="grid gap-3">
      <h2 className="text-xl lg:text-2xl">Yet to be scheduled</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4 xl:grid-cols-4">{list.map((l) => <SoonCard key={l.id} lot={l} />)}</div>
    </section>
  );
}

/** A logged-out lot card: opens the public lot page, where bidding is locked. */
export function PublicLotCard({ lot: l, now, className, compact }: { lot: PublicLot; now: number; className?: string; compact?: boolean }) {
  const p = l.highest ?? l.base;
  return (
    <Link href={`/auctions/${l.id}`} className={cn("group/card flex min-w-0 flex-col overflow-hidden rounded-m border border-line bg-sheet no-underline transition duration-200 hover:-translate-y-1 hover:border-line-strong hover:shadow-[0_14px_32px_var(--shadow)]", className)}>
      <div className="overflow-hidden"><LotImage lot={l} className={cn("w-full rounded-none transition duration-500 group-hover/card:scale-105", compact ? "aspect-[2/1]" : "aspect-[16/9]")} /></div>
      <div className={cn("grid", compact ? "gap-1.5 p-3" : "gap-2 p-4")}>
        <p className="truncate text-xs font-semibold uppercase tracking-wider text-muted">{l.city} · <TypeName t={l.type} /></p>
        <h3 className={compact ? "line-clamp-2 text-base" : "text-lg"}>{l.title}</h3>
        <div className={cn("flex items-end justify-between", compact ? "gap-2" : "gap-3")}>
          <div><span key={l.highest ? 1 : 0} className="block text-xs text-muted">{l.highest ? "Highest bid" : "Starting price"}</span><b translate="no" className={cn("font-display font-medium tabular-nums", compact ? "text-lg" : "text-2xl")}>{inr(p)}</b></div>
          <div className="shrink-0 whitespace-nowrap text-right"><span key={now < l.start ? 1 : 0} className="block text-xs text-muted">{now < l.start ? "Opens in" : "Closes in"}</span><b translate="no" className={cn("tabular-nums", now > 0 && l.end - now < 3_600_000 && now >= l.start && "text-brick")}>{now ? left((now < l.start ? l.start : l.end) - now) : "…"}</b></div>
        </div>
        <p className="flex justify-between text-sm text-muted"><span key={l.participants}>{l.participants ? `${l.participants} ${l.participants === 1 ? "bidder" : "bidders"}` : "No bids yet"}</span><span className="font-semibold text-ink opacity-0 transition group-hover/card:opacity-100">View →</span></p>
      </div>
    </Link>
  );
}
