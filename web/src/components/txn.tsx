"use client";
import { useState } from "react";
import { PAY_MODES, REF_LABEL, modeLabel, txnProblem, type PayMode } from "@/lib/txn";
import { FilterSelect } from "./filters";
import { Field, TextInput } from "./forms";
import { Modal } from "./modal";
import { Button } from "./ui";

/** "Bank transfer · ref ABC123", or just "Cash". For tables and activity lines. */
export const txnText = (mode?: string | null, ref?: string | null) => [modeLabel(mode), ref && `ref ${ref}`].filter(Boolean).join(" · ");

/**
 * Ask how a payment was made and its reference, for every payment the company records (EMD received, EMD refunded, deposit, balance).
 * Give it a `key` that changes with what it is about, so each new payment starts with fresh fields.
 */
export function TxnModal({ open, title, intro, initialRef = "", submitLabel, pending, onClose, onSubmit }: {
  open: boolean; title: string; intro?: string; initialRef?: string; submitLabel: string; pending: boolean; onClose: () => void; onSubmit: (t: { mode: PayMode; ref: string }) => void;
}) {
  const [mode, setMode] = useState<PayMode>("transfer"), [ref, setRef] = useState(initialRef), [error, setError] = useState("");
  const go = () => {
    const problem = txnProblem(mode, ref);
    if (problem) setError(problem); else onSubmit({ mode, ref: ref.trim() });
  };
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={pending} onClick={go}>{submitLabel}</Button></>}>
      <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); go(); }}>
        {intro && <p className="text-muted">{intro}</p>}
        <div className="grid gap-1.5">
          <span className="text-sm font-medium" aria-hidden="true">How was it paid?</span>
          <FilterSelect className="w-full" label="How was it paid?" value={mode} onChange={(v) => { setMode(v as PayMode); setError(""); }} options={PAY_MODES} />
        </div>
        <Field label={REF_LABEL[mode]} error={error} hint={mode === "cash" ? "Leave empty if no receipt was written." : "From the bank statement or the paper in your hand."}>
          {(a) => <TextInput {...a} value={ref} onChange={(e) => { setRef(e.target.value); setError(""); }} autoComplete="off" />}
        </Field>
      </form>
    </Modal>
  );
}
