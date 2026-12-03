"use client";
import Link from "next/link";
import { LotImage } from "@/components/art";
import { StartChecklist } from "@/components/engage";
import { lotStatus } from "@/lib/auction";
import { inr, left } from "@/lib/format";
import { useMyEmd, useMyWins } from "@/lib/queries";
import type { LotSummary, User } from "@/lib/types";
import { buttonClass, cn } from "@/components/ui";

const pill = "rounded-full px-2.5 py-0.5 text-xs font-semibold";

/** What a bidder sees above the catalogue: live bids, how past ones ended, or the first steps. */
export function BidderStrip({ me, lots, now }: { me: User; lots: LotSummary[]; now: number }) {
  const { data: emd } = useMyEmd();
  const { data: wins } = useMyWins();
  const mine = lots.filter((l) => l.myBid != null);
  const live = mine.filter((l) => lotStatus(l, now) === "live").sort((a, b) => a.end - b.end);
  const past = mine.filter((l) => lotStatus(l, now) === "ended").sort((a, b) => b.end - a.end).slice(0, 3);
  const due = (wins ?? []).filter((w) => w.status === "awaiting_deposit" || w.status === "awaiting_balance");
  const next = lots.filter((l) => lotStatus(l, now) === "live" && l.myBid == null).sort((a, b) => a.end - b.end).slice(0, 3);

  return (
    <>
      {due.length > 0 && (
        <section aria-label="Payment due" className="flex flex-wrap items-center justify-between gap-3 rounded-m border border-warn-fg/40 bg-warn-bg p-4 text-warn-fg">
          <p><b>{due.length === 1 ? `Payment due for ${due[0].lotTitle}.` : `Payment due on ${due.length} properties you won.`}</b> Pay on time to keep the property.</p>
          <Link href="/my-bids" className={cn(buttonClass("secondary"), "no-underline")}>See what to pay</Link>
        </section>
      )}

      {live.length > 0 ? (
        <section aria-label="Your live bids" className="rounded-m border border-line bg-sheet p-4 md:p-5">
          <h2 className="text-xl">Your live bids</h2>
          <ul className="mt-2 divide-y divide-line">
            {live.map((l) => {
              const winning = l.leaderId === me.id;
              return (
                <li key={l.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 py-3">
                  <LotImage lot={l} className="row-span-2 h-11 w-14 rounded-s" />
                  <b className="truncate">{l.title}</b>
                  <Link href={`/auctions/${l.id}`} className={cn(buttonClass(winning ? "secondary" : "primary"), "row-span-2 no-underline")}>{winning ? "View" : "Bid again"}</Link>
                  <span className="text-sm text-muted">
                    <span className={cn(pill, winning ? "bg-leaf-soft text-live" : "bg-brick-soft text-brick")}>{winning ? "Winning" : "Outbid"}</span>{" "}
                    Top bid {inr(l.highest ?? l.base)} · yours {inr(l.myBid ?? 0)} · closes in {left(l.end - now)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : mine.length > 0 ? (
        <section aria-label="Your recent activity" className="grid gap-4 rounded-m border border-line bg-sheet p-4 md:p-5">
          <div><h2 className="text-xl">Nothing live on your bids</h2><p className="text-sm text-muted">Here is how your last auctions ended, and what is closing soon.</p></div>
          {past.length > 0 && (
            <ul className="grid gap-3 md:grid-cols-3">
              {past.map((l) => {
                const won = l.leaderId === me.id;
                return (
                  <li key={l.id} className="overflow-hidden rounded-s border border-line">
                    <div className="relative">
                      <LotImage lot={l} className="aspect-[16/6] w-full" />
                      <span className={cn(pill, "absolute left-2 top-2", won ? "bg-leaf-soft text-live" : "bg-warn-bg text-warn-fg")}>{won ? "Won" : "Not won"}</span>
                    </div>
                    <div className="grid gap-0.5 p-3 text-sm">
                      <b className="truncate">{l.title}</b>
                      <span className="text-muted">Final {inr(l.highest ?? l.base)} · your last bid {inr(l.myBid ?? 0)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {next.length > 0 && (
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-muted">Closing soon, worth a look</h3>
              <ul className="divide-y divide-line">
                {next.map((l) => (
                  <li key={l.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 py-3">
                    <LotImage lot={l} className="row-span-2 h-11 w-14 rounded-s" />
                    <b className="truncate">{l.title}</b>
                    <Link href={`/auctions/${l.id}`} className={cn(buttonClass("primary"), "row-span-2 no-underline")}>View and bid</Link>
                    <span className="text-sm text-muted">{inr(l.highest ?? l.base)} · {l.participants} bidders · closes in {left(l.end - now)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ) : (
        <StartChecklist lots={lots} emd={emd} />
      )}
    </>
  );
}
