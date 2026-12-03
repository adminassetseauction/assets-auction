"use client";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BANDS, lotStatus, minNextBid } from "@/lib/auction";
import { api } from "@/lib/api";
import { inr, when } from "@/lib/format";
import { useSearches, useToggleWatch } from "@/lib/queries";
import type { EmdPayment, LotDetail, LotSummary, SavedSearch, Win } from "@/lib/types";
import { Field, TextInput } from "./forms";
import { Icon } from "./icons";
import { useUi } from "./providers";
import { Button, Panel, cn } from "./ui";

// ---------- add to calendar ----------
const icsTime = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");

/** Downloads an .ics with the opening (if still ahead) and the close, each with a reminder, for any calendar app. */
export function CalendarButton({ lot, now }: { lot: LotSummary; now: number }) {
  const url = typeof location === "undefined" ? "" : location.href;
  const event = (uid: string, title: string, at: number, alarmMin: number) => [
    "BEGIN:VEVENT", `UID:${uid}-${lot.id}@assetseauction.online`, `DTSTAMP:${icsTime(now)}`, `DTSTART:${icsTime(at - 15 * 60_000)}`, `DTEND:${icsTime(at)}`,
    `SUMMARY:${icsText(title)}`, `DESCRIPTION:${icsText(url)}`, `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(title)}`, `TRIGGER:-PT${alarmMin}M`, "END:VALARM", "END:VEVENT"];
  const save = () => {
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Assets eAuction//EN",
      ...(lot.start > now ? event("open", `Bidding opens: ${lot.title}`, lot.start + 15 * 60_000, 15) : []),
      ...event("close", `Bidding closes: ${lot.title}`, lot.end, 30), "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = `auction-${lot.id}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  if (lotStatus(lot, now) === "ended" || lot.draft) return null;
  return <Button variant="secondary" size="sm" onClick={save}><Icon name="clock" className="size-4" />Add to calendar</Button>;
}

/** Keep a property on your list (My bids and the home page's "Watching" filter). Bidders only. */
export function WatchButton({ lot }: { lot: LotSummary }) {
  const toggle = useToggleWatch();
  const [on, setOn] = useState<boolean | null>(null); // the live stream catches up a few seconds later
  const watching = on ?? lot.watching;
  return (
    <Button variant="secondary" size="sm" aria-pressed={watching} disabled={toggle.isPending}
      onClick={() => toggle.mutate(lot.id, { onSuccess: (r) => setOn(r.watching) })}>
      <Icon name="heart" className={cn("size-4", watching && "fill-current text-brick")} />{watching ? "Watching" : "Watch"}
    </Button>
  );
}

// ---------- cost and loan planner ----------
/** Monthly instalment for a loan of p at a yearly rate (percent) over n years. */
export const emi = (p: number, ratePct: number, years: number) => {
  const r = ratePct / 1200, n = years * 12;
  if (p <= 0 || n <= 0) return 0;
  return r === 0 ? p / n : (p * r * (1 + r) ** n) / ((1 + r) ** n - 1);
};

/** What winning at a given price means in cash: the payment schedule the auction terms set, government charges, and a home loan. */
export function CostPlanner({ lot }: { lot: LotDetail }) {
  const suggested = lot.highest ? lot.highest + lot.step : lot.base;
  const [price, setPrice] = useState(suggested), [duty, setDuty] = useState(11), [loanPct, setLoanPct] = useState(75), [rate, setRate] = useState(8.5), [years, setYears] = useState(20);
  const ok = (n: number) => Number.isFinite(n) && n >= 0;
  const p = ok(price) ? price : 0;
  const deposit = Math.max(Math.ceil(p / 4) - lot.emd, 0), balance = p - Math.ceil(p / 4), charges = Math.round((p * (ok(duty) ? duty : 0)) / 100);
  const loan = Math.min(Math.round((p * (ok(loanPct) ? Math.min(loanPct, 90) : 0)) / 100), balance);
  const own = p + charges - loan, monthly = Math.round(emi(loan, ok(rate) ? rate : 0, ok(years) ? years : 0));
  const num = (v: number, set: (n: number) => void, step = 1) => ({ type: "number", inputMode: "decimal" as const, min: 0, step, value: Number.isFinite(v) ? v : "", onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.valueAsNumber) });

  return (
    <Panel title="Plan your budget" id="budget">
      <p className="-mt-1 mb-4 text-sm text-muted">Try a winning price to see what you pay, and when. Estimates only: the sale documents and your bank decide the final figures.</p>
      <div className="grid items-start gap-x-4 gap-y-3 sm:grid-cols-2">
        <Field label="If you win at (₹)" hint={p === suggested ? `Next bid: ${inr(suggested)}.` : `${inr(p)}. Next bid is ${inr(suggested)}.`}>{(a) => <TextInput {...a} {...num(price, setPrice, lot.step)} />}</Field>
        <Field label="Stamp duty (%)" hint="With registration. Check the rate with the sub-registrar.">{(a) => <TextInput {...a} {...num(duty, setDuty, 0.5)} />}</Field>
      </div>
      <dl className="mt-4 grid gap-0 border-t border-line text-sm">
        {([
          ["Earnest money (paid before bidding)", inr(lot.emd)],
          ["Within 48 hours of winning (25% less EMD)", inr(deposit)],
          ["Within 15 days after that (balance)", inr(balance)],
          ["Stamp duty and registration (estimate)", inr(charges)],
        ] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line py-2"><dt className="text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
        <div className="flex justify-between gap-3 py-2.5 text-base"><dt className="font-semibold">Total cost</dt><dd className="font-display text-xl tabular-nums">{inr(p + charges)}</dd></div>
      </dl>

      <h3 className="mt-5 text-base">Paying the balance with a home loan</h3>
      <div className="mt-2 grid grid-cols-3 items-start gap-x-3 gap-y-3">
        <Field label="Loan (%)" hint="Banks lend about 75–90%.">{(a) => <TextInput {...a} {...num(loanPct, setLoanPct)} max={90} />}</Field>
        <Field label="Rate (% a year)">{(a) => <TextInput {...a} {...num(rate, setRate, 0.05)} />}</Field>
        <Field label="Years">{(a) => <TextInput {...a} {...num(years, setYears)} max={30} />}</Field>
      </div>
      <dl className="mt-3 grid gap-2">
        {([["Loan amount", inr(loan)], ["Monthly EMI", inr(monthly)], ["Your own money", inr(own)]] as const).map(([k, v]) => (
          <div key={k} className={cn("flex items-baseline justify-between gap-3 rounded-s border border-line bg-paper px-3 py-2.5", k === "Monthly EMI" && "border-ink")}><dt className="text-sm text-muted">{k}</dt><dd className="font-display text-lg font-semibold tabular-nums">{v}</dd></div>
        ))}
      </dl>
      {loan === balance && loanPct > 0 && <p className="mt-2 text-xs text-muted">The loan is capped at the balance: the 25% deposit is due within 48 hours, before most loans are sanctioned.</p>}
    </Panel>
  );
}

// ---------- getting started ----------
/** First steps for a new bidder. Hidden once every step is done. */
export function StartChecklist({ lots, emd }: { lots: LotSummary[]; emd: EmdPayment[] | undefined }) {
  const [hidden, setHidden] = useState(false);
  const steps = [
    { done: true, text: "Get verified", sub: "Your documents are checked. You can bid." },
    { done: lots.some((l) => l.watching), text: "Watch a property", sub: "Tap the heart on a listing to keep it on your list." },
    { done: !!emd?.length, text: "Pay earnest money", sub: "Pay the EMD for a property before bidding opens." },
    { done: lots.some((l) => l.myBid != null), text: "Place your first bid", sub: "Bids go up in fixed steps, and every bid is on record." },
  ];
  const left = steps.filter((s) => !s.done).length;
  if (!left || hidden || !emd) return null;
  return (
    <section aria-label="Getting started" className="rounded-m border border-line bg-sheet p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-lg">Getting started</h2><p className="text-sm text-muted">{steps.length - left} of {steps.length} done</p></div>
        <button type="button" onClick={() => setHidden(true)} className="min-h-11 rounded-s px-2 text-sm text-muted hover:bg-paper">Hide</button>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true"><div className="h-full rounded-full bg-leaf" style={{ width: `${((steps.length - left) / steps.length) * 100}%` }} /></div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.text} className="flex gap-3">
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold", s.done ? "border-leaf bg-leaf text-on-ink" : "border-line-strong text-muted")}>{s.done ? <Icon name="check" className="size-4" /> : i + 1}</span>
            <span><b className={cn("block text-sm", s.done && "text-muted line-through")}>{s.text}</b><span className="text-xs text-muted">{s.sub}</span></span>
          </li>
        ))}
      </ol>
      {!steps[3].done && <Link href="#auctions" className="mt-3 inline-block text-sm font-medium">See what is open now</Link>}
    </section>
  );
}

// ---------- auto-bid ----------
/** "Bid for me up to this much": one step at a time, only as needed to stay ahead. The limit is private to the bidder. */
export function AutoBid({ lot, leading, onChange }: { lot: LotDetail; leading: boolean; onChange: () => void }) {
  const qc = useQueryClient(), { toast } = useUi();
  const [open, setOpen] = useState(false), [cap, setCap] = useState("");
  const min = minNextBid(lot, lot.highest), on = lot.myAutoCap;
  const save = useMutation({
    mutationFn: (c: number | null) => api(`/lots/${lot.id}/autobid`, { method: "POST", body: { cap: c } }),
    onSuccess: (_d, c) => { toast(c ? `Auto-bid is on, up to ${inr(c)}` : "Auto-bid stopped", "ok"); setOpen(false); setCap(""); qc.invalidateQueries({ queryKey: ["lots"] }); onChange(); },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not save your limit.", "bad"),
  });
  return (
    <div className="mt-4 rounded-s border border-line bg-paper p-3 text-sm">
      {on != null && !open ? (
        <div className="grid gap-2">
          <p><b>Auto-bid is on, up to {inr(on)}.</b> We bid one step at a time for you, only as needed to stay ahead. Only you can see this limit.</p>
          {!leading && on < min && <p className="text-brick">The bidding has passed your limit. Raise it to keep going.</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => { setCap(String(on)); setOpen(true); }}>Change limit</Button>
            <Button variant="secondary" size="sm" disabled={save.isPending} onClick={() => save.mutate(null)}>Stop auto-bid</Button>
          </div>
        </div>
      ) : open ? (
        <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); save.mutate(Number(cap)); }}>
          <Field label="Bid for me up to (₹)" hint={`At least ${inr(min)}, the next bid. We never bid above this, and nobody else sees it.`}>
            {(a) => <TextInput {...a} type="number" inputMode="numeric" min={min} step={lot.step} value={cap} onChange={(e) => setCap(e.target.value)} autoFocus />}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={save.isPending || !cap}>{save.isPending ? "Saving…" : "Turn on auto-bid"}</Button>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-9 w-full items-center justify-between gap-2 text-left font-medium">
          <span>Bid automatically up to a limit</span><Icon name="plus" className="size-4" />
        </button>
      )}
    </div>
  );
}

// ---------- saved searches ----------
type Filters = Pick<SavedSearch, "q" | "city" | "type" | "band">;
export const searchLabel = (s: Filters) => [s.q && `“${s.q}”`, s.type, s.city, s.band && BANDS[s.band as keyof typeof BANDS]].filter(Boolean).join(" · ");

/** Save the current filters and get an email when a matching property is listed. */
export function SavedSearches({ current }: { current: Filters }) {
  const qc = useQueryClient(), { toast } = useUi(), { data: list } = useSearches();
  const refresh = () => qc.invalidateQueries({ queryKey: ["searches"] });
  const save = useMutation({
    mutationFn: () => api("/me/searches", { body: current }),
    onSuccess: () => { toast("Saved. We will email you when a matching property is listed.", "ok"); refresh(); },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not save the search.", "bad"),
  });
  const del = useMutation({ mutationFn: (id: number) => api(`/me/searches/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const any = !!(current.q || current.city || current.type || current.band);
  if (!any && !list?.length) return null;
  return (
    <section aria-label="Saved searches" className="-mt-2 grid gap-2 text-sm">
      {any && <div><Button variant="secondary" size="sm" disabled={save.isPending} onClick={() => save.mutate()}><Icon name="bell" className="size-4" />Email me when a property like this is listed</Button></div>}
      {!!list?.length && (
        <ul className="flex flex-wrap gap-2" aria-label="Your saved searches">
          {list.map((s) => (
            <li key={s.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sheet py-0.5 pl-3 pr-1 text-ink-2">
              <Icon name="bell" className="size-3.5" />{searchLabel(s)}
              <button type="button" aria-label={`Remove saved search ${searchLabel(s)}`} disabled={del.isPending} onClick={() => del.mutate(s.id)} className="grid size-8 place-items-center rounded-full text-muted hover:bg-paper">×</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- after you win ----------
/** A winner's three steps: the 25% deposit, the balance, then registration. Each shows what is due and by when. */
export function WinSteps({ w }: { w: Win }) {
  const stage = w.status === "awaiting_deposit" ? 0 : w.status === "awaiting_balance" ? 1 : w.status === "completed" ? 3 : -1;
  const steps = [
    { title: "Pay the deposit", text: w.depositAmount > 0 ? `${inr(w.depositAmount)}: 25% of the price (${inr(w.amount)}) less your earnest money of ${inr(w.emdPaid)}. Due by ${when(w.depositDueAt)}.` : "Nothing to pay: your earnest money already covers 25% of the price." },
    { title: "Pay the balance", text: `${inr(w.balanceAmount)}, due within 15 days of the deposit${w.balanceDueAt ? `: by ${when(w.balanceDueAt)}` : ""}.` },
    { title: "Registration", text: "Once the balance is received, Assets eAuction arranges the sale deed and registration with you. Keep your ID and bank details ready." },
  ];
  return (
    <Panel title={w.lotTitle}>
      {w.status === "defaulted" ? <p className="rounded-s bg-brick-soft px-3 py-2 text-sm text-brick">The payments were not completed in time, so the earnest money of {inr(w.emdPaid)} was forfeited under the auction terms and the property can be re-auctioned.</p> : (
        <ol className="grid gap-4">
          {steps.map((s, i) => {
            const done = i < stage, now = i === stage;
            return (
              <li key={s.title} className="flex gap-3" aria-current={now ? "step" : undefined}>
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold", done ? "border-leaf bg-leaf text-on-ink" : now ? "border-ink bg-ink text-on-ink" : "border-line-strong text-muted")}>{done ? <Icon name="check" className="size-4" /> : i + 1}</span>
                <span><b className="block">{s.title}{done && <span className="ml-2 text-xs font-medium text-leaf">Done</span>}{now && <span className="ml-2 text-xs font-medium text-brick">Next</span>}</b><span className="text-sm text-muted">{s.text}</span></span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-4 text-xs text-muted">Pay by NEFT or RTGS to the Assets eAuction earnest money account and keep the UTR. The company marks each step as received, and this page updates then.</p>
    </Panel>
  );
}
