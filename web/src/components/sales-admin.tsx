"use client";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { inr, when } from "@/lib/format";
import { useSettlements } from "@/lib/queries";
import type { Settlement, SettlementStatus } from "@/lib/types";
import { Modal } from "./modal";
import { useUi } from "./providers";
import { DataTable, type Col } from "./table";
import { TxnModal, txnText } from "./txn";
import { Button, KpiRow, StatusBadge } from "./ui";

const LABEL: Record<SettlementStatus, [string, "ok" | "warn" | "bad" | "ended"]> = {
  no_sale: ["No sale", "ended"], awaiting_deposit: ["Awaiting deposit", "warn"], awaiting_balance: ["Awaiting balance", "warn"], completed: ["Completed", "ok"], defaulted: ["Defaulted", "bad"],
};

/** What happens after each close: record the winner's deposit and balance (how it was paid, and the reference), or mark a default. */
export function SalePayments() {
  const { data: rows } = useSettlements();
  const qc = useQueryClient(), { toast } = useUi();
  const [tx, setTx] = useState<{ step: "deposit" | "balance"; s: Settlement } | null>(null), [def, setDef] = useState<Settlement | null>(null);
  const run = useMutation({
    mutationFn: (v: { lotId: number; action: string; body?: object }) => api(`/admin/settlements/${v.lotId}/${v.action}`, { body: v.body ?? {} }),
    onSuccess: (_d, v) => { setTx(null); setDef(null); toast(v.action === "default" ? "Marked as defaulted. The earnest money is forfeited." : "Payment recorded.", "ok"); qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not save.", "bad"),
  });
  if (!rows) return <div className="h-64 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading sale payments" />;

  const open = rows.filter((s) => s.status === "awaiting_deposit" || s.status === "awaiting_balance");
  const sum = (f: (s: Settlement) => number) => open.reduce((n, s) => n + f(s), 0);
  const cell = (due: number | null, at: number | null, mode: string | null, ref: string | null, amount: number) =>
    at ? <div className="whitespace-nowrap">{inr(amount)}<div className="text-xs text-leaf">Received {when(at)}</div><div className="text-xs text-muted">{txnText(mode, ref)}</div></div>
      : <div className="whitespace-nowrap">{inr(amount)}{due && <div className="text-xs text-muted">Due {when(due)}</div>}</div>;
  const cols: Col<Settlement>[] = [
    { header: "Property", cell: (s) => <Link href={`/auctions/${s.lotId}`} className="font-semibold">{s.lotTitle}</Link> },
    { header: "Winner", cell: (s) => s.winnerName ?? "—" },
    { header: "Price", align: "right", cell: (s) => (s.winnerId ? inr(s.amount) : "—") },
    { header: "Deposit (25% less EMD)", align: "right", cell: (s) => (s.winnerId ? cell(s.depositDueAt, s.depositAt, s.depositMode, s.depositRef, s.depositAmount) : "—") },
    { header: "Balance", align: "right", cell: (s) => (s.winnerId ? cell(s.balanceDueAt, s.balanceAt, s.balanceMode, s.balanceRef, s.balanceAmount) : "—") },
    { header: "Status", cell: (s) => <StatusBadge kind={LABEL[s.status][1]}>{LABEL[s.status][0]}</StatusBadge> },
    { header: "", align: "right", className: "w-px whitespace-nowrap", cell: (s) => s.status === "awaiting_deposit" || s.status === "awaiting_balance" ? (
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="go" onClick={() => setTx({ step: s.status === "awaiting_deposit" ? "deposit" : "balance", s })}>{s.status === "awaiting_deposit" ? "Record deposit" : "Record balance"}</Button>
        <Button size="sm" variant="quiet" onClick={() => setDef(s)}>Mark defaulted</Button>
      </div>) : null },
  ];
  return (
    <>
      <KpiRow items={[{ value: open.length, label: "Sales in progress" }, { value: inr(sum((s) => (s.status === "awaiting_deposit" ? s.depositAmount : 0))), label: "Deposits to collect" }, { value: inr(sum((s) => s.balanceAmount)), label: "Balances to collect" }]} />
      <DataTable caption="Sale payments" cols={cols} rows={rows} rowKey={(s) => s.lotId} pageSize={10} resetKey="sales" noun="sales" empty="No auction has closed yet." />
      <TxnModal key={`${tx?.step}:${tx?.s.lotId}`} open={!!tx} pending={run.isPending} onClose={() => setTx(null)}
        onSubmit={(v) => tx && run.mutate({ lotId: tx.s.lotId, action: tx.step, body: v })}
        title={tx?.step === "deposit" ? "Record the deposit" : "Record the balance"}
        intro={tx ? `${inr(tx.step === "deposit" ? tx.s.depositAmount : tx.s.balanceAmount)} from ${tx.s.winnerName} · ${tx.s.lotTitle}` : undefined}
        submitLabel="Mark received" />
      <Modal open={!!def} onClose={() => setDef(null)} title="Mark this sale as defaulted?"
        footer={<><Button variant="secondary" onClick={() => setDef(null)}>Cancel</Button><Button variant="danger" disabled={run.isPending} onClick={() => def && run.mutate({ lotId: def.lotId, action: "default" })}>Mark defaulted</Button></>}>
        <p>{def?.winnerName} did not complete the payments for “{def?.lotTitle}”. Their earnest money of {inr(def?.emdPaid)} is forfeited under the auction terms. This cannot be undone.</p>
      </Modal>
    </>
  );
}
