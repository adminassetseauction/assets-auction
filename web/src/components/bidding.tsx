"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { lotStatus, minNextBid, timeText } from "@/lib/auction";
import { clockTime, inr, inrShort, inrWords } from "@/lib/format";
import { utrSchema } from "@/lib/schemas";
import { ApiError, type LotDetail, type User } from "@/lib/types";
import { AutoBid } from "./engage";
import { Field, TextInput } from "./forms";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { Pagination, usePaged } from "./pagination";
import { useUi } from "./providers";
import { Button, cn } from "./ui";

type Gate = "view" | "closed" | "upcoming" | "emd" | "pending" | "ok";

function gateOf(lot: LotDetail, now: number, me: User): Gate {
  if (me.role !== "bidder") return "view";
  const st = lotStatus(lot, now);
  if (st === "ended") return "closed";
  if (st === "upcoming") return "upcoming";
  return lot.emdState === "paid" ? "ok" : lot.emdState === "pending" ? "pending" : "emd";
}

export function BidPanel({ lot, now, me, updatedAt, onRefresh }: { lot: LotDetail; now: number; me: User; updatedAt: number; onRefresh: () => void }) {
  const qc = useQueryClient(), { toast, announce } = useUi();
  const st = lotStatus(lot, now), min = minNextBid(lot, lot.highest), gate = gateOf(lot, now, me);
  const leading = lot.leaderId === me.id, iBid = lot.myBid != null;

  // The bid is "minimum plus whole steps". When someone else bids, the minimum moves and the amount follows it.
  const [extra, setExtra] = useState(0);
  const amount = min + extra * lot.step;
  // A typed amount, while the box is being edited. It counts as the next whole step at or above it (never below the minimum).
  const [typed, setTyped] = useState<string | null>(null);
  const rupees = typed == null ? 0 : Number(typed.replace(/\D/g, ""));
  const stepsFor = (v: number) => Math.max(0, Math.ceil((v - min) / lot.step));
  const sure = typed == null || !rupees ? amount : min + stepsFor(rupees) * lot.step; // what will actually be bid
  const [dlg, setDlg] = useState<null | "bid" | "confirm" | "emd" | "history">(null);
  const [locked, setLocked] = useState(0);
  const panel = useRef<HTMLDivElement>(null);

  const bid = useMutation({
    mutationFn: (a: number) => api(`/lots/${lot.id}/bid`, { method: "POST", body: { amount: a } }),
    onSuccess: (_d, a) => { toast(`Bid of ${inr(a)} placed`, "ok"); setExtra(0); setDlg(null); qc.invalidateQueries({ queryKey: ["lots"] }); },
    onError: (e) => {
      toast(e instanceof Error ? e.message : "The bid was not placed.", "bad");
      if (e instanceof ApiError && e.min) setExtra(0);
      setDlg(null);
    },
  });

  // Tell screen-reader users about the changes that matter. Never the clock tick.
  const seen = useRef({ highest: lot.highest, leader: lot.leaderId, end: lot.end, closing: false, closed: st === "ended" });
  useEffect(() => {
    const s = seen.current;
    if (lot.leaderId !== s.leader) {
      if (s.leader === me.id && lot.leaderId !== me.id) {
        announce(`You were outbid. The current bid is ${inr(lot.highest)}.`);
        toast(`You were outbid. The current bid is ${inr(lot.highest)}.`, "bad");
        try { navigator.vibrate?.(200); } catch { /* not supported */ }
      }
      else if (lot.leaderId === me.id) announce("You are the highest bidder.");
    }
    if (lot.end > s.end) announce("Closing time extended.");
    if (st === "live" && lot.end - now < 60_000 && !s.closing) { s.closing = true; announce("Less than one minute left."); }
    if (st === "ended" && !s.closed) { s.closed = true; announce(`Auction closed. Final bid ${inr(lot.highest)}.${leading ? " You won." : ""}`); }
    seen.current = { ...s, highest: lot.highest, leader: lot.leaderId, end: lot.end };
  }, [lot.leaderId, lot.highest, lot.end, st, now, me.id, leading, announce, toast]);

  const stale = locked < min, closed = st !== "live";

  // the stepper, quick amounts and Bid button: inline in the panel on desktop, in a sheet from the bid bar on phones
  const bidForm = (inline: boolean) => (
    <form onSubmit={(e) => { e.preventDefault(); if (typed != null) { if (rupees) setExtra(stepsFor(rupees)); setTyped(null); } setLocked(sure); setDlg("confirm"); }} className="grid gap-3">
      <div className="text-sm text-muted">Your bid</div>
      <div className="grid grid-cols-[56px_1fr_56px] overflow-hidden rounded-s border border-line-strong">
        <button type="button" aria-label={`Lower bid by ${inr(lot.step)}`} disabled={leading || extra === 0} onClick={() => setExtra(extra - 1)} className="grid min-h-14 place-items-center bg-paper text-xl hover:enabled:bg-line disabled:text-line-strong"><Icon name="minus" /></button>
        <input aria-label="Your bid in rupees, or type an amount" inputMode="numeric" autoComplete="off" disabled={leading} value={typed ?? inr(amount)}
          onFocus={(e) => { setTyped(String(amount)); requestAnimationFrame(() => e.target.select()); }} onChange={(e) => setTyped(e.target.value)}
          onBlur={() => { if (typed != null && rupees) setExtra(stepsFor(rupees)); setTyped(null); }}
          className="min-w-0 border-x border-line-strong bg-transparent px-1 text-center font-display text-lg outline-none focus:bg-paper min-[400px]:text-xl" />
        <button type="button" aria-label={`Raise bid by ${inr(lot.step)}`} disabled={leading} onClick={() => setExtra(extra + 1)} className="grid min-h-14 place-items-center bg-paper text-xl hover:enabled:bg-line disabled:text-line-strong"><Icon name="plus" /></button>
      </div>
      {typed != null && rupees > 0 && sure !== rupees && <p role="status" className="-mt-1 text-xs font-medium text-warn-fg">{rupees < min ? `The minimum bid is ${inr(min)}.` : `Bids go in steps of ${inr(lot.step)}.`} This will be {inr(sure)}.</p>}
      <div className="grid grid-cols-3 gap-2">
        {[0, 2, 5].map((n) => (
          <button key={n} type="button" disabled={leading} onClick={() => { setTyped(null); setExtra(n); }} className="min-h-11 rounded-s border border-line-strong bg-sheet text-sm font-medium text-ink-2 hover:enabled:border-ink disabled:opacity-60">{inrShort(min + n * lot.step)}</button>
        ))}
      </div>
      <Button id={inline ? "bid-button" : undefined} type="submit" variant="go" size="lg" block disabled={leading}>{leading ? "You are leading" : `Bid ${inr(sure)}`}</Button>
      <p className="text-xs text-muted">Tap the amount to type your own. Bids go up in multiples of {inr(lot.step)}.</p>
    </form>
  );

  return (
    <>
      <div ref={panel} id="bid-panel" tabIndex={-1} aria-label="Bidding"
        className={cn("grid gap-4 rounded-m border border-line border-t-[3px] bg-sheet p-3.5 md:p-6 lg:grid-cols-2 lg:gap-12", leading ? "border-t-leaf" : iBid && !leading ? "border-t-brick" : "border-t-ink")}>
        <div className="min-w-0">
        <div className="rounded-m border-2 border-live bg-paper p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-live">{lot.highest ? "Current bid" : "Starting price"}</span>
          <b key={lot.highest ?? 0} className="block animate-[bump_.9s_ease-out] mt-1 font-display text-[26px] font-medium leading-none tracking-tight text-live lg:text-4xl">{inr(lot.highest ?? lot.base)}</b>
          {lot.highest != null && <p className="mt-1.5 text-sm font-medium text-ink-2">{lot.highest > lot.base ? `${+((lot.highest / lot.base - 1) * 100).toFixed(1)}% above the starting price` : "At the starting price"} · {lot.bidCount} {lot.bidCount === 1 ? "bid" : "bids"} from {lot.participants} {lot.participants === 1 ? "bidder" : "bidders"}</p>}
          {gate === "view" && <p className="mt-2 text-sm font-semibold">{!lot.highest ? "No bids yet." : `${st === "ended" ? "Winner" : "Highest bidder"}: ${lot.leaderName ?? "—"}`}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted">
            <span>Updated {updatedAt ? clockTime(updatedAt) : "just now"}</span>
            <button type="button" onClick={onRefresh} className="inline-flex min-h-8 items-center gap-1 rounded-s px-1.5 font-medium text-ink-2 hover:bg-sheet"><Icon name="refresh" className="size-4" />Refresh</button>
            <button type="button" onClick={() => setDlg("history")} className="inline-flex min-h-8 items-center gap-1 rounded-s px-1.5 font-medium text-ink-2 hover:bg-sheet"><Icon name="clock" className="size-4" />Bid history</button>
          </div>
        </div>
        {gate !== "view" && <p className={cn("mt-2 flex items-center gap-2 text-sm", leading ? "font-semibold text-leaf" : iBid && st === "live" ? "font-semibold text-brick" : "")}>
          {!lot.highest ? "No bids yet. Be the first." : leading ? <><Icon name="check" className="size-4" />{st === "ended" ? "You won this auction" : "You are the highest bidder"}</>
            : <>{iBid && st === "live" ? "You have been outbid. " : ""}{st === "ended" ? "Another bidder won this auction" : "Another bidder holds the highest bid"}</>}
        </p>}

        </div>

        <div className="min-w-0 lg:self-center">
          <div>
          {gate === "view" && (
            <dl className="flex flex-wrap gap-2">
              {([["Bidders", lot.participants], ["Bids", lot.bidCount], ["Online now", lot.online], ["Total EMD", inr(lot.emdCollected)], ["Bid step", inr(lot.step)]] as const).map(([l, v]) => (
                <div key={l} className="min-w-[calc(50%-4px)] flex-1 basis-[120px] sm:min-w-[150px] sm:basis-[150px] rounded-s border border-line bg-sheet px-3 py-3"><dd className="whitespace-nowrap text-base font-semibold sm:text-lg">{v}</dd><dt className="text-xs text-muted">{l}</dt></div>
              ))}
            </dl>
          )}
          {gate === "upcoming" && lot.emdState === "paid" && <Notice icon="check" tone="ok">Your earnest money is confirmed. You can bid as soon as it opens {timeText(lot, now).replace("Opens in ", "in ")}.</Notice>}
          {gate === "upcoming" && lot.emdState === "pending" && <Notice icon="clock">Your earnest-money payment is being verified. You will be able to bid when bidding opens {timeText(lot, now).replace("Opens in ", "in ")}.</Notice>}
          {gate === "upcoming" && lot.emdState === "none" && (
            <div className="grid gap-3">
              <Notice icon="shield">Bidding opens {timeText(lot, now).replace("Opens in ", "in ")}. Pay the earnest money of <b>{inr(lot.emd)}</b> now: verification can take up to 2 hours, so paying early lets you bid the moment it opens. It is refunded if you do not win.</Notice>
              <Button id="emd-open" size="lg" block onClick={() => setDlg("emd")}>Pay earnest money now</Button>
            </div>
          )}
          {gate === "closed" && <Notice icon="info" tone={leading ? "ok" : undefined}>{leading ? <>You won this auction. <Link href="/my-bids#won" className="font-semibold">See your next steps</Link>.</> : `Auction closed at ${inr(lot.highest)}.`}</Notice>}
          {gate === "pending" && <Notice icon="clock">Your earnest-money payment is being verified. This usually takes under 2 hours. You can bid once it is confirmed.</Notice>}
          {gate === "emd" && (
            <div className="grid gap-3">
              <Notice icon="shield">Pay the earnest money of <b>{inr(lot.emd)}</b> to bid. It is refunded if you do not win. Verification can take up to 2 hours and this auction closes sooner than that, so you may miss it. Pay before an auction opens next time.</Notice>
              <Button id="emd-open" size="lg" block onClick={() => setDlg("emd")}>Pay earnest money to bid</Button>
            </div>
          )}
          {gate === "ok" && <div className="max-lg:hidden">{bidForm(true)}</div>}
          {gate === "ok" && st === "live" && <AutoBid lot={lot} leading={leading} onChange={onRefresh} />}
        </div>
        {gate !== "view" && <p className="mt-3 flex gap-1.5 text-xs text-muted"><Icon name="info" className="size-4" />A bid in the last {lot.extendMin} minutes extends the close by {lot.extendMin} minutes.</p>}
        </div>
      </div>

      {/* Phones: the bid bar, always on screen: the next bid and Place bid, or the earnest-money step */}
      {gate !== "view" && gate !== "closed" && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line-strong bg-sheet px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-pop lg:hidden">
          <div className="min-w-0"><div className="truncate text-xs text-muted">{gate === "ok" ? "Next bid at least" : lot.highest ? "Current bid" : "Starting price"} · {timeText(lot, now)}</div><b className="font-display text-xl">{inrShort(gate === "ok" ? min : lot.highest ?? lot.base)}</b></div>
          {gate === "pending" ? <span className="text-sm font-medium text-muted">EMD being verified</span>
            : <Button variant="go" onClick={() => {
                if (gate === "emd" || (gate === "upcoming" && lot.emdState === "none")) { setDlg("emd"); return; }
                if (gate === "ok") { setDlg("bid"); return; }
                panel.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              }} disabled={gate === "ok" && leading}>{gate === "ok" ? (leading ? "You are leading" : "Place bid") : gate === "upcoming" && lot.emdState !== "none" ? "Details" : "Pay EMD"}</Button>}
        </div>
      )}

      <Modal open={dlg === "bid"} onClose={() => setDlg(null)} title="Place a bid" fallbackFocus="#bid-panel">{bidForm(false)}</Modal>

      <Modal open={dlg === "history"} onClose={() => setDlg(null)} title="Bid history" fallbackFocus="#bid-panel"><BidHistory lot={lot} meId={me.id} /></Modal>

      <Modal open={dlg === "confirm"} onClose={() => setDlg(null)} title="Confirm your bid" fallbackFocus="#bid-panel"
        footer={<>
          <Button variant="secondary" onClick={() => setDlg(null)}>Cancel</Button>
          {stale && !closed && <Button variant="secondary" onClick={() => setLocked(min)}>Use {inr(min)}</Button>}
          <Button variant="go" disabled={stale || closed || bid.isPending} onClick={() => bid.mutate(locked)}>{bid.isPending ? "Placing…" : "Confirm bid"}</Button>
        </>}>
        <p className="text-muted">Bids cannot be withdrawn.</p>
        <div className="mt-3 font-display text-[28px] lg:text-4xl">{inr(locked)}</div>
        <p className="mb-3 text-sm text-ink-2">Rupees {inrWords(locked)}</p>
        <p className="text-sm">{lot.title}<br />Closes {timeText(lot, now).replace("Closes in ", "in ")}</p>
        {closed && <p role="alert" className="mt-3 rounded-s bg-brick-soft px-3 py-2 text-sm text-brick">This auction has closed. Your bid was not placed.</p>}
        {stale && !closed && <p role="alert" className="mt-3 rounded-s bg-warn-bg px-3 py-2 text-sm text-warn-fg">Someone bid first. The minimum is now {inr(min)}.</p>}
      </Modal>

      <EmdModal open={dlg === "emd"} onClose={() => setDlg(null)} lot={lot} />
    </>
  );
}

function Notice({ icon, tone, children }: { icon: "info" | "clock" | "shield" | "check"; tone?: "ok"; children: React.ReactNode }) {
  return <div className={cn("flex gap-3 rounded-m px-4 py-3 text-sm", tone === "ok" ? "bg-leaf-soft text-leaf" : "bg-warn-bg text-warn-fg")}><Icon name={icon} className="mt-0.5 size-5" /><span>{children}</span></div>;
}

function EmdModal({ open, onClose, lot }: { open: boolean; onClose: () => void; lot: LotDetail }) {
  const qc = useQueryClient(), { toast } = useUi();
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(utrSchema), defaultValues: { amount: lot.emd, utr: "" } });
  useEffect(() => { if (!open) reset({ amount: lot.emd, utr: "" }); }, [open, reset, lot.emd]);
  const submit = handleSubmit(async (v) => {
    try {
      await api(`/lots/${lot.id}/emd`, { body: v });
      toast("Payment submitted. We will confirm it shortly.", "ok");
      qc.invalidateQueries({ queryKey: ["lots"] });
      onClose();
    } catch (e) {
      const f = e instanceof ApiError ? e.fieldErrors : undefined;
      setError(f?.amount ? "amount" : "utr", { message: e instanceof ApiError ? f?.amount ?? f?.utr ?? e.message : "Could not submit. Try again." });
    }
  });
  return (
    <Modal open={open} onClose={onClose} title="Pay earnest money" fallbackFocus="#bid-panel">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <p>Transfer <b>{inr(lot.emd)}</b> by NEFT or RTGS to the Assets eAuction earnest money account, then enter the UTR number.</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-s border border-dashed border-line-strong bg-paper p-3 text-sm">
          <dt className="text-muted">Account</dt><dd className="font-semibold">Assets eAuction Earnest Money Account</dd>
          <dt className="text-muted">Number</dt><dd className="font-semibold">5020 0012 3456 78</dd>
          <dt className="text-muted">IFSC</dt><dd className="font-semibold">HDFC0001234</dd>
        </dl>
        <Field label="Amount transferred (₹)" error={errors.amount?.message} hint={`The earnest money for this property is ${inr(lot.emd)}.`}>{(a) => <TextInput {...a} type="number" inputMode="numeric" min={1} step={1} {...register("amount", { valueAsNumber: true })} />}</Field>
        <Field label="UTR number" error={errors.utr?.message} hint="Cheques are not accepted.">{(a) => <TextInput {...a} placeholder="e.g. HDFCR52025100812345" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} {...register("utr")} />}</Field>
        <div className="-mx-6 -mb-6 flex flex-wrap justify-end gap-2 bg-paper px-6 py-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Submitting…" : "Submit for verification"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function BidHistory({ lot, meId }: { lot: LotDetail; meId: string }) {
  const pg = usePaged(lot.bids, 6);
  return (
    <>
    <ul aria-label="Bid history" className="text-sm">
      {pg.rows.map((b) => (
        <li key={b.id} className={cn("grid grid-cols-[1fr_auto] gap-x-3 border-b border-line py-2.5 last:border-0", b.by === meId && "-mx-2 bg-leaf-soft px-2")}>
          <b className="font-display text-base">{inr(b.amount)}</b><time className="text-xs text-muted">{clockTime(b.at)}</time>
          <span>{b.byName}{b.by === meId ? " (you)" : ""}</span>
        </li>
      ))}
      {!lot.bids.length && <li className="py-3 text-muted">No bids yet</li>}
    </ul>
    <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} noun="bids" />
    </>
  );
}
