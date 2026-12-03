"use client";
import Link from "next/link";
import { useState } from "react";
import { lotStatus } from "@/lib/auction";
import { activeCount, matchesFilters, NO_FILTERS, type PublicFilters } from "@/lib/public-filters";
import { useMyEmd, useMyWins } from "@/lib/queries";
import type { LotSummary, User } from "@/lib/types";
import { filterChips } from "./explorer";
import { Icon } from "./icons";
import { InstallBanner } from "./install";
import { AllFilters, MobileCard, Row, UTabs, type FilterTab } from "./mobile";
import { Button, StatusBadge, cn } from "./ui";

const PAGE = 10;

/** The bidder's own state on a card: leading or outbid on a live bid, else whether the earnest money is in. */
export function useBidTag(me: User, now: number) {
  const { data: emd } = useMyEmd();
  return function tag(l: LotSummary) {
    if (l.myBid != null && lotStatus(l, now) === "live") return l.leaderId === me.id ? <StatusBadge kind="ok">Leading</StatusBadge> : <StatusBadge kind="bad">Outbid</StatusBadge>;
    const p = emd?.find((x) => x.lotId === l.id);
    return p ? <StatusBadge kind={p.status === "pending" ? "warn" : "ok"}>{p.status === "pending" ? "EMD being checked" : "EMD paid"}</StatusBadge> : null;
  };
}

/** The signed-in bidder's Auctions tab on phones: payments due, live bids, search with All filters, and Live / Opening soon / Invited. */
export function BidderHome({ me, lots, now }: { me: User; lots: LotSummary[]; now: number }) {
  const { data: wins } = useMyWins();
  const tag = useBidTag(me, now);
  const [q, setQ] = useState(""), [f, setF] = useState<PublicFilters>(NO_FILTERS), [tab, setTab] = useState(0), [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(false), [ftab, setFtab] = useState<FilterTab>("city");
  const patch = (p: Partial<PublicFilters>) => { setF((o) => ({ ...o, ...p })); setShown(PAGE); };

  const st = (l: LotSummary) => lotStatus(l, now);
  const hit = (l: LotSummary) => (!q.trim() || `${l.title} ${l.locality} ${l.city}`.toLowerCase().includes(q.trim().toLowerCase())) && matchesFilters(l, f, now);
  const open_ = lots.filter((l) => st(l) === "live" || st(l) === "upcoming").filter(hit);
  const pools = [
    open_.filter((l) => st(l) === "live").sort((a, b) => a.end - b.end),
    open_.filter((l) => st(l) === "upcoming").sort((a, b) => a.start - b.start),
    open_.filter((l) => l.visibility === "private").sort((a, b) => a.end - b.end),
  ];
  const list = pools[tab];
  const myLive = lots.filter((l) => l.myBid != null && st(l) === "live").sort((a, b) => a.end - b.end);
  const due = (wins ?? []).filter((w) => w.status === "awaiting_deposit" || w.status === "awaiting_balance");
  const chips = filterChips(f, patch), n = activeCount(f) + (f.type ? 1 : 0);
  const chip = "flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px]";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <h1 className="sr-only">Auctions</h1>
      <div className="-mx-4 -mt-4 md:-mx-8 [&:empty]:hidden"><InstallBanner /></div>
      {due.length > 0 && (
        <Link href="/my-bids#won" className="flex items-center gap-3 rounded-[12px] bg-warn-bg p-3.5 text-sm text-warn-fg no-underline">
          <Icon name="clock" className="size-5 shrink-0" />
          <span className="flex-1"><b>{due.length === 1 ? `Payment due for ${due[0].lotTitle}` : `Payment due on ${due.length} properties you won`}</b><br />Pay on time to keep the property.</span>
          <Icon name="back" className="size-5 shrink-0 rotate-180" />
        </Link>
      )}

      {myLive.length > 0 && (
        <section aria-label="Your live bids">
          <div className="mb-3 flex items-baseline justify-between"><h2 className="font-display text-[18px] leading-tight">Your live bids</h2><Link href="/my-bids" className="text-[13px] font-semibold text-live no-underline">View all</Link></div>
          <Row label="Your live bids, swipe for more">{myLive.map((l) => <MobileCard key={l.id} lot={l} now={now} tag={tag(l)} />)}</Row>
        </section>
      )}

      <div className="grid gap-2.5">
        <div role="search" className="flex items-center gap-2">
          <label className="flex h-[42px] min-w-0 flex-1 items-center gap-2 rounded-full border border-line-strong bg-sheet px-3.5 focus-within:border-ink focus-within:ring-3 focus-within:ring-line">
            <Icon name="search" className="size-[18px] shrink-0 text-muted" />
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Search by area, project or city" aria-label="Search auctions" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
          </label>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button type="button" onClick={() => setOpen(true)} className={cn(chip, "rounded-[8px] border-line-strong font-semibold")}><Icon name="filter" className="size-4" />All filters{n > 0 && <span className="grid size-5 place-items-center rounded-full bg-live text-xs text-on-live">{n}</span>}</button>
          {chips.map(([t, off]) => <button key={t} type="button" onClick={off} aria-label={`Remove ${t}`} className={cn(chip, "border-live bg-leaf-soft font-semibold text-live")}>{t} ✕</button>)}
        </div>
      </div>

      <div>
        <UTabs label="Auctions" tabs={[`Live now (${pools[0].length})`, `Opening soon (${pools[1].length})`, `Invited (${pools[2].length})`]} value={tab} onPick={(i) => { setTab(i); setShown(PAGE); }} />
        <div className="grid gap-3">
          {list.length ? list.slice(0, shown).map((l) => <MobileCard key={l.id} lot={l} now={now} wide tag={tag(l)} />)
            : <div className="grid justify-items-center gap-3 rounded-[12px] border border-line bg-sheet px-4 py-10 text-center">
                <b>{tab === 2 && !q && !n ? "No private auctions for you yet" : "No auctions match"}</b>
                <span className="text-sm text-muted">{tab === 2 && !q && !n ? "When the company invites you to a private auction, it shows here." : "Clear the search or a filter to see more."}</span>
                {(q || n > 0) && <Button variant="secondary" onClick={() => { setQ(""); setF(NO_FILTERS); }}>Clear all</Button>}
              </div>}
          {list.length > shown && <Button variant="secondary" onClick={() => setShown(shown + PAGE)}>Show more ({list.length - shown} left)</Button>}
        </div>
      </div>

      <AllFilters open={open} onClose={() => setOpen(false)} withSoon={false} f={f} setF={(v) => { setF(v); setShown(PAGE); }} lots={lots.filter((l) => st(l) !== "ended")} total={list.length} tab={ftab} setTab={setFtab} />
    </div>
  );
}
