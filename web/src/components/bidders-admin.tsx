"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { inr, when } from "@/lib/format";
import { useApplications, useEmdPayments, usePeople } from "@/lib/queries";
import { applicantSchema, type ApplicantForm } from "@/lib/schemas";
import { ApiError, type EmdPayment, type Person } from "@/lib/types";
import { CredentialsModal, type Creds } from "./credentials";
import { FilterSelect, SearchBox, Toolbar, matches } from "./filters";
import { Field, TextInput, inputClass } from "./forms";
import { Icon, type IconName } from "./icons";
import { Modal } from "./modal";
import { Pagination, usePaged } from "./pagination";
import { useUi } from "./providers";
import { DataTable, type Col } from "./table";
import { Button, EmptyState, KpiRow, Panel, StatusBadge, cn } from "./ui";
import { Avatar } from "./avatar";
import { Count, TabPanel, Tabs } from "./tabs";
import { TxnModal, txnText } from "./txn";

/* ---------- verified bidders ---------- */
export function VerifiedBidders() {
  const { data: people } = usePeople();
  const qc = useQueryClient(), { toast } = useUi();
  const [creds, setCreds] = useState<Creds | null>(null);
  const [q, setQ] = useState(""), [status, setStatus] = useState("all");
  const [view, setView] = useState<string | null>(null);
  const reset = useMutation({
    mutationFn: (id: string) => api<{ username: string; password: string }>(`/admin/people/${id}/reset`, { body: {} }),
    onSuccess: (r) => setCreds({ title: "New password", ...r }),
  });
  const toggle = useMutation({
    mutationFn: (p: Person) => api(`/admin/people/${p.id}/active`, { body: { active: !p.active } }),
    onSuccess: (_r, p) => { toast(p.active ? "Disabled. They are logged out immediately." : "Enabled."); qc.invalidateQueries({ queryKey: ["admin"] }); },
  });
  if (!people) return <div className="h-64 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading bidders" />;

  const cols: Col<Person>[] = [
    { header: "Name", cell: (p) => <span className="font-semibold">{p.name}</span> },
    { header: "Username", cell: (p) => <code>{p.username}</code> },
    { header: "Status", cell: (p) => <StatusBadge kind={p.active ? "ok" : "ended"}>{p.active ? "Active" : "Disabled"}</StatusBadge> },
    { header: "", align: "right", className: "w-px whitespace-nowrap", cell: (p) => (
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={() => reset.mutate(p.id)}>Reset password</Button>
        <Button size="sm" variant="secondary" onClick={() => setView(p.id)}>Details</Button>
        <Button size="sm" variant="quiet" onClick={() => toggle.mutate(p)}>{p.active ? "Disable" : "Enable"}</Button>
      </div>) },
  ];
  return (
    <>
      <p className="mb-4 text-muted">Resetting a password or disabling a login signs the person out at once.</p>
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search bidders" placeholder="Search by name or username" />
        <FilterSelect value={status} onChange={setStatus} label="Login status" options={[["all", "All bidders"], ["active", "Active"], ["disabled", "Disabled"]]} />
      </Toolbar>
      <DataTable caption="Verified bidders" cols={cols} rows={people.filter((p) => matches(q, p.name, p.username) && (status === "all" || (status === "active") === p.active))}
        rowKey={(p) => p.id} pageSize={8} resetKey={`${q}|${status}`} noun="bidders" empty="No bidders match. Clear the search or the filter." />
      <CredentialsModal creds={creds} onClose={() => setCreds(null)} />
      <BidderDetails key={view ?? "none"} person={people.find((p) => p.id === view) ?? null} onClose={() => setView(null)} onReset={(id) => reset.mutate(id)} onToggle={(p) => toggle.mutate(p)} />
    </>
  );
}

const REFUND = { due: "Refund due", retained: "Kept toward the price", refunded: "Refunded", forfeited: "Forfeited" } as const;

/** The amount the bidder says they sent, when it is not the EMD the property asks for. Check the bank statement before confirming. */
const Short = ({ p }: { p: EmdPayment }) => p.amount === p.required ? null : <div className="text-xs font-medium text-brick">Required {inr(p.required)}</div>;

function PayStatus({ p }: { p: EmdPayment }) {
  if (p.status === "pending") return <StatusBadge kind="warn">Check bank statement</StatusBadge>;
  return <StatusBadge kind={p.refund === "forfeited" ? "ended" : p.refund === "refunded" ? "upcoming" : "ok"}>{p.refund ? REFUND[p.refund] : "Received"}</StatusBadge>;
}

/* ---------- one bidder: overview, payments, activity ---------- */
function BidderDetails({ person, onClose, onReset, onToggle }: { person: Person | null; onClose: () => void; onReset: (id: string) => void; onToggle: (p: Person) => void }) {
  const { data: pay } = useEmdPayments();
  const [tab, setTab] = useState("overview");
  const { startReceive, startRefund, txnModal } = useEmdActions();
  const rows = (pay ?? []).filter((p) => p.bidderId === person?.id);
  const sum = (f: (p: EmdPayment) => boolean) => rows.filter(f).reduce((n, p) => n + p.amount, 0);
  const received = sum((p) => p.status === "verified"), waiting = sum((p) => p.status === "pending");
  const pending = rows.filter((p) => p.status === "pending").length;

  const facts: [string, string | null | undefined][] = person ? [
    ["Bidder ID", person.id], ["Username", person.username], ["Mobile", person.phone], ["Email", person.email],
    ["Address", person.address], ["City", person.city], ["Verified", when(person.verifiedOn)],
  ] : [];

  return (
    <>
    <Modal open={!!person} onClose={onClose} title={person?.name ?? ""}
      footer={person && <>
        <Button variant="quiet" onClick={() => onReset(person.id)}>Reset password</Button>
        <Button variant="quiet" onClick={() => onToggle(person)}>{person.active ? "Disable login" : "Enable login"}</Button>
        <Button onClick={onClose}>Done</Button>
      </>}>
      {person && (
        <div className="grid gap-4">
          <div className="-mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Avatar name={person.name} className="size-9 text-xs" />
            <span>{person.id}{person.city ? ` · ${person.city}` : ""}</span>
            <StatusBadge kind={person.active ? "ok" : "ended"}>{person.active ? "Active" : "Disabled"}</StatusBadge>
          </div>
          <Tabs label="Bidder sections" value={tab} onChange={setTab} tabs={[
            { key: "overview", label: "Overview" },
            { key: "payments", label: <>Payments<Count n={pending} /></> },
            { key: "activity", label: "Activity" },
          ]} />
          <TabPanel id={tab}>
            {tab === "overview" && (
              <div className="grid gap-5">
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-6 gap-y-3 text-sm">
                  {facts.map(([k, v]) => <div key={k} className={cn("min-w-0", k === "Address" && "col-span-full")}><dt className="text-xs text-muted">{k}</dt><dd className="mt-0.5 break-words font-medium">{v || "—"}</dd></div>)}
                </dl>
                <KpiRow items={[{ value: inr(received), label: "EMD received" }, { value: inr(waiting), label: "Awaiting bank check" }]} />
              </div>
            )}
            {tab === "payments" && (rows.length ? (
              <ul aria-label="EMD payments">
                {rows.map((p) => (
                  <li key={p.id} className="grid gap-x-3 gap-y-1 border-b border-line py-3 first:pt-0 last:border-0">
                    <div className="min-w-0"><b className="break-words font-semibold">{p.lotTitle}</b><div className="text-xs text-muted">{txnText(p.mode, p.utr)} · {when(p.at)}</div>
                      {p.refundedAt && <div className="text-xs text-muted">Refunded {when(p.refundedAt)} · {txnText(p.refundMode, p.refundRef)}</div>}</div>
                    <div className="flex flex-wrap items-center gap-2"><span className="font-display text-lg">{inr(p.amount)}</span><Short p={p} /><PayStatus p={p} />
                      {p.status === "pending" && <Button size="sm" variant="go" onClick={() => startReceive(p)}>Mark received</Button>}
                      {p.refund === "due" && <Button size="sm" variant="go" onClick={() => startRefund(p)}>Mark refunded</Button>}</div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-muted">No EMD payments yet.</p>)}
            {tab === "activity" && (
              <ul className="grid text-sm">
                {[...rows.map((p) => ({ at: p.at, title: p.status === "pending" ? "EMD payment submitted" : "EMD payment received", note: `${inr(p.amount)} · ${p.lotTitle}`, ok: p.status === "verified" })),
                  ...rows.filter((p) => p.refundedAt).map((p) => ({ at: p.refundedAt!, title: "EMD refunded", note: `${inr(p.amount)} · ${p.lotTitle} · ${txnText(p.refundMode, p.refundRef)}`, ok: true })),
                  { at: person.verifiedOn, title: "Verified and login issued", note: "", ok: true }].sort((a, b) => b.at - a.at).map((e, i, all) => (
                  <li key={i} className="grid grid-cols-[14px_1fr] gap-3 pb-4">
                    <span className="relative mt-1.5 grid justify-items-center">
                      <i className={cn("size-2.5 rounded-full", e.ok ? "bg-leaf" : "bg-warn-fg")} />
                      {i < all.length - 1 && <i className="absolute top-4 h-[calc(100%+12px)] w-px bg-line" />}
                    </span>
                    <div><b>{e.title}</b><div className="text-xs text-muted">{e.note ? `${e.note} · ` : ""}{when(e.at)}</div></div>
                  </li>
                ))}
              </ul>
            )}
          </TabPanel>
        </div>
      )}
    </Modal>
    {txnModal}
    </>
  );
}

/** Mark a payment received, or record its refund. Both ask how it was paid and the reference. Shared by the bidder's details and the EMD ledger. */
function useEmdActions() {
  const qc = useQueryClient(), { toast } = useUi();
  const [tx, setTx] = useState<{ kind: "receive" | "refund"; p: EmdPayment } | null>(null);
  const done = (msg: string) => { setTx(null); toast(msg, "ok"); qc.invalidateQueries({ queryKey: ["admin"] }); };
  const bad = (e: Error) => toast(e.message || "Could not save.", "bad");
  const save = useMutation({
    mutationFn: (v: { mode: string; ref: string }) => api(`/admin/emd/${tx!.p.id}${tx!.kind === "refund" ? "/refund" : ""}`, { body: v }),
    onSuccess: () => done(tx?.kind === "refund" ? "Refund recorded." : "Marked received. The bidder can now bid."), onError: bad,
  });
  const txnModal = (
    <TxnModal key={`${tx?.kind}:${tx?.p.id}`} open={!!tx} pending={save.isPending} onClose={() => setTx(null)} onSubmit={(v) => save.mutate(v)}
      title={tx?.kind === "refund" ? "Record the refund" : "Mark as received"}
      intro={tx ? `${inr(tx.p.amount)} · ${tx.p.lotTitle}` : undefined} initialRef={tx?.kind === "receive" ? tx.p.utr : ""}
      submitLabel={tx?.kind === "refund" ? "Mark refunded" : "Mark received"} />
  );
  return { startReceive: (p: EmdPayment) => setTx({ kind: "receive", p }), startRefund: (p: EmdPayment) => setTx({ kind: "refund", p }), txnModal };
}

/* ---------- every EMD payment, with its refund ---------- */
const stateOf = (p: EmdPayment) => (p.status === "pending" ? "pending" : p.refund ?? "received");

export function EmdLedger() {
  const { data: pay } = useEmdPayments();
  const { startReceive, startRefund, txnModal } = useEmdActions();
  const [q, setQ] = useState(""), [state, setState] = useState("all");
  if (!pay) return <div className="h-64 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading EMD payments" />;
  const sum = (...s: string[]) => pay.filter((p) => s.includes(stateOf(p))).reduce((n, p) => n + p.amount, 0);
  const cols: Col<EmdPayment>[] = [
    { header: "Bidder", cell: (p) => <span className="font-semibold">{p.bidderName}</span> },
    { header: "Property", cell: (p) => p.lotTitle },
    { header: "Amount", align: "right", cell: (p) => <>{inr(p.amount)}<Short p={p} /></> },
    { header: "Paid", cell: (p) => <div className="whitespace-nowrap">{when(p.at)}<div className="text-xs text-muted">{txnText(p.mode, p.utr)}</div></div> },
    { header: "Status", cell: (p) => <PayStatus p={p} /> },
    { header: "Refund", cell: (p) => p.refundedAt ? <div className="whitespace-nowrap">{when(p.refundedAt)}<div className="text-xs text-muted">{txnText(p.refundMode, p.refundRef)}</div></div> : "—" },
    { header: "", align: "right", className: "w-px whitespace-nowrap", cell: (p) => p.status === "pending"
      ? <Button size="sm" variant="go" onClick={() => startReceive(p)}>Mark received</Button>
      : p.refund === "due" ? <Button size="sm" variant="go" onClick={() => startRefund(p)}>Mark refunded</Button> : null },
  ];
  return (
    <>
      <KpiRow items={[{ value: inr(sum("received", "due", "retained", "refunded", "forfeited")), label: "EMD received" }, { value: inr(sum("pending")), label: "Awaiting bank check" },
        { value: inr(sum("due")), label: "Refunds due" }, { value: inr(sum("refunded")), label: "Refunded" }]} />
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search EMD payments" placeholder="Search by bidder, property or UTR" />
        <FilterSelect value={state} onChange={setState} label="Status" options={[["all", "All"], ["pending", "Awaiting bank check"], ["received", "Received"], ["due", "Refund due"], ["refunded", "Refunded"], ["retained", "Kept toward the price"], ["forfeited", "Forfeited"]]} />
      </Toolbar>
      <DataTable caption="EMD payments" cols={cols} rows={pay.filter((p) => matches(q, p.bidderName, p.lotTitle, p.utr) && (state === "all" || stateOf(p) === state))}
        rowKey={(p) => p.id} pageSize={10} resetKey={`${q}|${state}`} noun="payments" empty="No EMD payments match. Clear the search or the filter." />
      {txnModal}
    </>
  );
}

/* ---------- verification ---------- */
const CHECK: Record<string, { icon: IconName; tone: string }> = {
  ok: { icon: "check", tone: "text-leaf" },
  wait: { icon: "clock", tone: "text-warn-fg" },
  no: { icon: "x", tone: "text-brick" },
};
const RESULTS = [["wait", "Pending"], ["ok", "Verified"], ["no", "Does not match"]] as const;

export function Verification({ onAdd }: { onAdd: () => void }) {
  const { data: apps } = useApplications();
  const qc = useQueryClient(), { toast } = useUi();
  const [creds, setCreds] = useState<Creds | null>(null);
  const [q, setQ] = useState("");
  const filtered = (apps ?? []).filter((a) => matches(q, a.name, a.email, a.city, a.phone));
  const pg = usePaged(filtered, 4, q);
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => api<{ username?: string; password?: string; emailed?: boolean }>(`/admin/applications/${id}`, { body: { approve } }),
    onSuccess: (r, v) => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      if (v.approve && r.username) setCreds({ title: "Bidder approved", username: r.username, password: r.password!, emailed: r.emailed });
      else toast("Application rejected.");
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not save.", "bad"),
  });
  const setCheck = useMutation({
    mutationFn: (v: { id: string; check: string; value: string }) => api(`/admin/applications/${v.id}`, { method: "PATCH", body: { check: v.check, value: v.value } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "applications"] }),
    onError: (e) => toast(e instanceof Error ? e.message : "Could not save.", "bad"),
  });
  if (!apps) return <div className="h-64 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading applications" />;

  return (
    <div className="grid gap-6">
      <p className="text-muted">Record the result of each check, then approve and issue a login.</p>
      {apps.length > 0 && <Toolbar><SearchBox value={q} onChange={setQ} label="Search applicants" placeholder="Search by name, email, city or phone" /></Toolbar>}
      {apps.length > 0 && !filtered.length && <p className="text-muted">No applicants match your search.</p>}
      {apps.length ? pg.rows.map((a) => {
        const clear = Object.values(a.checks).every((c) => c === "ok");
        return (
          <Panel key={a.id}>
            <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr_auto] lg:items-start">
              <div className="min-w-0">
                <h2 className="text-xl">{a.name}</h2>
                <div className="mt-1.5"><StatusBadge kind="upcoming">Applicant</StatusBadge> <span className="ml-1 text-sm text-muted">{a.city}</span></div>
                <p className="mt-2 text-sm">{a.email}<br />{a.phone}<br />{a.address || a.city}<br />Applied {when(a.submitted)}</p>
              </div>
              <ul className="grid gap-2 text-sm">
                {Object.entries(a.checks).map(([k, v]) => (
                  <li key={k} className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                    <span className={CHECK[v].tone}><Icon name={CHECK[v].icon} className="size-4" /></span>
                    <label htmlFor={`${a.id}-${k}`}>{k}</label>
                    <select id={`${a.id}-${k}`} value={v} disabled={setCheck.isPending} onChange={(e) => setCheck.mutate({ id: a.id, check: k, value: e.target.value })} className={`${inputClass} min-h-9 w-auto py-1.5 text-sm`}>
                      {RESULTS.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button variant="go" disabled={!clear || decide.isPending} title={clear ? undefined : "Every check must be verified first"} onClick={() => decide.mutate({ id: a.id, approve: true })}>Approve and issue login</Button>
                <Button variant="secondary" disabled={decide.isPending} onClick={() => decide.mutate({ id: a.id, approve: false })}>Reject</Button>
              </div>
            </div>
          </Panel>
        );
      }) : <EmptyState title="All caught up" action={<Button onClick={onAdd}>Add bidder</Button>}>New applications will appear here. You can also add someone yourself.</EmptyState>}
      <Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} noun="applicants" />
      <CredentialsModal creds={creds} onClose={() => setCreds(null)} />
    </div>
  );
}

/* ---------- add a bidder (starts their verification) ---------- */
export function AddBidderModal({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  const qc = useQueryClient(), { toast } = useUi();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<ApplicantForm>({ resolver: zodResolver(applicantSchema) });
  useEffect(() => { if (!open) reset(); }, [open, reset]);
  const submit = handleSubmit(async (v) => {
    try {
      await api("/admin/applications", { body: v });
      toast("Bidder added. Record each check, then approve.", "ok");
      qc.invalidateQueries({ queryKey: ["admin"] });
      onAdded();
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) for (const [k, m] of Object.entries(e.fieldErrors)) setError(k as keyof ApplicantForm, { message: m });
      else toast("Could not add the bidder. Try again.", "bad");
    }
  });
  return (
    <Modal open={open} onClose={onClose} title="Add bidder" fallbackFocus="#add-bidder">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <p className="text-muted">Start verification for someone you have been introduced to. Their checks begin as pending.</p>
        <Field label="Full name" error={errors.name?.message}>{(a) => <TextInput {...a} autoComplete="off" {...register("name")} />}</Field>
        <Field label="Mobile number" error={errors.phone?.message}>{(a) => <TextInput {...a} type="tel" autoComplete="off" {...register("phone")} />}</Field>
        <Field label="Email" error={errors.email?.message}>{(a) => <TextInput {...a} type="email" autoComplete="off" {...register("email")} />}</Field>
        <Field label="Full address" error={errors.address?.message}>{(a) => <TextInput {...a} autoComplete="off" {...register("address")} />}</Field>
        <Field label="City" error={errors.city?.message}>{(a) => <TextInput {...a} autoComplete="off" {...register("city")} />}</Field>
        <div className="-mx-6 -mb-6 flex justify-end gap-2 bg-paper px-6 py-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Adding…" : "Add bidder"}</Button>
        </div>
      </form>
    </Modal>
  );
}
