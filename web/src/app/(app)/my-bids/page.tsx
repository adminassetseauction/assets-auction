"use client";
import Link from "next/link";
import { useState } from "react";
import { SearchBox, Toolbar, matches } from "@/components/filters";
import { Count, TabPanel, Tabs, useHashTab } from "@/components/tabs";
import { DataTable, type Col } from "@/components/table";
import { LinkButton, EmptyState, KpiRow, PageHeader, Stack, StatusBadge } from "@/components/ui";
import { WinSteps } from "@/components/engage";
import { txnText } from "@/components/txn";
import { lotStatus, timeText } from "@/lib/auction";
import { useNow } from "@/lib/clock";
import { inr, when } from "@/lib/format";
import { useLots, useMe, useMyEmd, useMyWins } from "@/lib/queries";
import type { EmdPayment, LotSummary } from "@/lib/types";

const KEYS = ["active", "closed", "won", "emd"];

export default function MyBidsPage() {
  const { data: me } = useMe();
  const { data: lots } = useLots();
  const { data: emd } = useMyEmd();
  const { data: wins } = useMyWins();
  const now = useNow();
  const [tab, setTab] = useHashTab(KEYS, "active");
  const [q, setQ] = useState("");
  if (!lots || !me || now === 0) return <div className="h-64 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading your bids" />;

  const hit = (l: LotSummary) => matches(q, l.title, l.locality, l.city);
  const mine = lots.filter((l) => l.myBid != null);
  const active = mine.filter((l) => lotStatus(l, now) !== "ended"), closed = mine.filter((l) => lotStatus(l, now) === "ended");
  const leading = active.filter((l) => l.leaderId === me.id).length, won = closed.filter((l) => l.leaderId === me.id).length;

  const result = (l: LotSummary) => {
    const st = lotStatus(l, now), lead = l.leaderId === me.id;
    if (st === "ended") return lead ? <StatusBadge kind="ok">Won</StatusBadge> : l.myBid != null ? <StatusBadge kind="ended">Not won</StatusBadge> : <StatusBadge kind="ended">Closed</StatusBadge>;
    return lead ? <StatusBadge kind="ok">Leading</StatusBadge> : <StatusBadge kind="bad">Outbid</StatusBadge>;
  };
  const cols: Col<LotSummary>[] = [
    { header: "Property", cell: (l) => <><Link href={`/auctions/${l.id}`} className="font-semibold">{l.title}</Link><div className="text-xs text-muted">{[l.city, l.state].filter(Boolean).join(", ")}</div></> },
    { header: "My last bid", align: "right", cell: (l) => inr(l.myBid) },
    { header: "Current bid", align: "right", cell: (l) => inr(l.highest) },
    { header: "Status", cell: result },
    { header: "Time", cell: (l) => <span className="whitespace-nowrap">{timeText(l, now)}</span> },
    { header: "", cell: (l) => <LinkButton href={`/auctions/${l.id}`} size="sm" variant={lotStatus(l, now) === "live" && l.leaderId !== me.id ? "primary" : "secondary"}>{lotStatus(l, now) === "live" && l.leaderId !== me.id ? "Bid again" : "View"}</LinkButton> },
  ];
  const emdStatus = (p: EmdPayment): [string, "ok" | "warn" | "bad" | "ended"] =>
    p.status === "pending" ? ["Awaiting confirmation", "warn"]
    : p.refund === "due" ? ["Refund due", "warn"] : p.refund === "refunded" ? ["Refunded", "ok"]
    : p.refund === "retained" ? ["Counted toward the price", "ok"] : p.refund === "forfeited" ? ["Forfeited", "bad"] : ["Confirmed", "ok"];
  const emdCols: Col<EmdPayment>[] = [
    { header: "Property", cell: (p) => <Link href={`/auctions/${p.lotId}`} className="font-semibold">{p.lotTitle}</Link> },
    { header: "Amount", align: "right", cell: (p) => inr(p.amount) },
    { header: "UTR", cell: (p) => <code>{p.utr}</code> },
    { header: "Paid", cell: (p) => <span className="whitespace-nowrap">{when(p.at)}</span> },
    { header: "Status", cell: (p) => { const [t, k] = emdStatus(p); return <StatusBadge kind={k}>{t}</StatusBadge>; } },
    { header: "Refund", cell: (p) => p.refundedAt ? <span className="whitespace-nowrap">{when(p.refundedAt)}<div className="text-xs text-muted">{txnText(p.refundMode, p.refundRef)}</div></span> : "—" },
  ];
  const empty = (title: string, text: string) => <EmptyState title={title} action={<LinkButton href="/">Browse auctions</LinkButton>}>{text}</EmptyState>;
  const table = (rows: LotSummary[], caption: string, none: ReturnType<typeof empty>) => rows.length
    ? <><Toolbar><SearchBox value={q} onChange={setQ} label="Search these auctions" placeholder="Search by title, area or city" /></Toolbar>
        <DataTable caption={caption} cols={cols} rows={rows.filter(hit)} rowKey={(l) => l.id} pageSize={8} resetKey={`${tab}|${q}`} noun="auctions" empty="No auctions match your search." /></>
    : none;

  return (
    <Stack>
      <PageHeader title="My bids" description="Your bids, wins and earnest money." />
      <KpiRow items={[{ value: leading, label: "Currently leading" }, { value: active.length - leading, label: "Outbid" }, { value: won, label: "Won" }]} />
      <div>
        <Tabs label="My bids" value={tab} onChange={setTab} tabs={[
          { key: "active", label: <>Bidding<Count n={active.length} /></> }, { key: "closed", label: "Closed" }, { key: "won", label: <>Won<Count n={wins?.length ?? 0} /></> }, { key: "emd", label: "EMD" }]} />
        <TabPanel id={tab}>
          {tab === "active" && table(active, "Active bids", empty("No active bids", "Open a live auction to place your first bid."))}
          {tab === "closed" && table(closed, "Closed auctions", empty("No closed auctions yet", "Results appear here after an auction you bid on closes."))}
          {tab === "won" && (wins ? (wins.length
            ? <div className="grid max-w-[720px] gap-4">{wins.map((w) => <WinSteps key={w.lotId} w={w} />)}</div>
            : empty("No wins yet", "When you win an auction, the payments you owe and their dates appear here."))
            : <div className="h-40 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading your wins" />)}
          {tab === "emd" && (emd ? (emd.length
            ? <DataTable caption="Your earnest-money payments" cols={emdCols} rows={emd} rowKey={(p) => p.id} pageSize={8} resetKey="emd" noun="payments" empty="No payments." />
            : <EmptyState title="No EMD payments yet" action={<LinkButton href="/">Browse auctions</LinkButton>}>Earnest money you pay for an auction appears here, with its status.</EmptyState>)
            : <div className="h-40 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading payments" />)}
        </TabPanel>
      </div>
    </Stack>
  );
}
