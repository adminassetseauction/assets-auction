"use client";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FilterSelect, SearchBox, Toolbar, matches } from "@/components/filters";
import { AccessBadge, DemoBadge, LotStatusBadge } from "@/components/lots";
import { Modal } from "@/components/modal";
import { useUi } from "@/components/providers";
import { DataTable, type Col } from "@/components/table";
import { Icon } from "@/components/icons";
import { useHash } from "@/components/shell";
import { Button, KpiRow, LinkButton, PageHeader, Stack, StatusBadge } from "@/components/ui";
import { api } from "@/lib/api";
import { lotStatus } from "@/lib/auction";
import { useNow } from "@/lib/clock";
import { inr, when } from "@/lib/format";
import { useEmdPayments, useLots } from "@/lib/queries";
import type { LotSummary } from "@/lib/types";

export default function ListingsPage() {
  const { data: lots } = useLots();
  const { data: pay } = useEmdPayments();
  const now = useNow(), qc = useQueryClient(), { toast } = useUi();
  const [del, setDel] = useState<LotSummary | null>(null);
  const [q, setQ] = useState(""), [status, setStatus] = useState("all"), [access, setAccess] = useState("all"), [add, setAdd] = useState(false);
  // "Review drafts" after a bulk upload links here with #drafts
  const hash = useHash(), [seen, setSeen] = useState("");
  if (hash !== seen) { setSeen(hash); if (hash === "#drafts") setStatus("draft"); }
  const remove = useMutation({
    mutationFn: (id: number) => api(`/admin/lots/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast("Listing deleted."); setDel(null); qc.invalidateQueries({ queryKey: ["lots"] }); },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not delete.", "bad"),
  });
  const demo = useMutation({
    mutationFn: (action: "add" | "hide" | "show") => api<{ count: number }>("/admin/demo", { body: { action } }),
    onSuccess: (r, action) => { toast(action === "add" ? (r.count ? `${r.count} demo listings added.` : "Demo listings are already there.") : action === "hide" ? `${r.count} demo listings removed and reset.` : `${r.count} fresh demo listings added.`); qc.invalidateQueries({ queryKey: ["lots"] }); },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not do that.", "bad"),
  });
  const stage = useMutation({
    mutationFn: ({ id, announced }: { id: number; announced: boolean }) => api(`/admin/lots/${id}`, { method: "PATCH", body: { announced } }),
    onSuccess: (_, v) => { toast(v.announced ? "Now on the landing page as yet to be scheduled." : "Saved as a draft, hidden from the site."); qc.invalidateQueries({ queryKey: ["lots"] }); },
    onError: (e) => toast(e instanceof Error ? e.message : "Could not do that.", "bad"),
  });
  if (!lots || now === 0) return <div className="h-64 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading listings" />;

  const emdByLot: Record<number, number> = {};
  for (const p of (pay ?? []).filter((x) => x.status === "verified")) emdByLot[p.lotId] = (emdByLot[p.lotId] ?? 0) + p.amount;
  const stat = (l: LotSummary) => (l.draft && l.announced ? "soon" : lotStatus(l, now));
  const count = (s: string) => lots.filter((l) => stat(l) === s).length;
  const rows = lots.filter((l) => matches(q, l.title, l.city, l.locality, l.type) && (status === "all" || stat(l) === status) && (access === "all" || l.visibility === access));
  const cols: Col<LotSummary>[] = [
    { header: "Property", cell: (l) => <><Link href={`/auctions/${l.id}`} className="font-semibold">{l.title}</Link><div className="text-xs text-muted">{[l.locality, l.city, l.state].filter(Boolean).join(", ")}</div></> },
    { header: "Status", cell: (l) => <span className="inline-flex flex-wrap gap-1"><LotStatusBadge lot={l} now={now} /><DemoBadge lot={l} />{l.draft && !l.media.length && <StatusBadge kind="bad">Needs photos</StatusBadge>}</span> },
    { header: "Access", cell: (l) => l.visibility === "private" ? <AccessBadge lot={l} /> : <span className="text-muted">Public</span> },
    { header: "Starting", align: "right", cell: (l) => l.draft ? "—" : inr(l.base) },
    { header: "Current", align: "right", cell: (l) => l.draft ? "—" : inr(l.highest) },
    { header: "Bidders", align: "right", cell: (l) => l.participants },
    { header: "EMD collected", align: "right", cell: (l) => inr(emdByLot[l.id] ?? 0) },
    { header: "Closes", cell: (l) => <span className="whitespace-nowrap">{l.draft ? "—" : when(l.end)}</span> },
    { header: "", align: "right", className: "w-px whitespace-nowrap", cell: (l) => (
      <div className="flex justify-end gap-2">
        <LinkButton href={`/admin/listings/${l.id}/edit`} size="sm" variant={l.draft ? "primary" : "secondary"}>{l.draft ? "Set up bidding" : "Edit"}</LinkButton>
        {(l.draft || (lotStatus(l, now) === "ended" && !l.bidCount)) && <Button size="sm" variant="secondary" disabled={stage.isPending} onClick={() => stage.mutate({ id: l.id, announced: l.draft && !l.announced })}>{!l.draft ? "Move to draft" : l.announced ? "Hide from site" : "Show on landing page"}</Button>}
        <Button size="sm" variant="quiet" onClick={() => setDel(l)}>Delete</Button>
      </div>) },
  ];

  return (
    <Stack>
      <PageHeader title="Listings" description="Every property on the site." action={<div className="flex flex-wrap gap-2">
        {lots.some((l) => l.demo)
          ? <Button variant="secondary" size="sm" className="lg:min-h-11 lg:px-4 lg:text-sm" disabled={demo.isPending} onClick={() => demo.mutate(lots.some((l) => l.demo && !l.hidden) ? "hide" : "show")}>{lots.some((l) => l.demo && !l.hidden) ? "Hide demo listings" : "Show demo listings"}</Button>
          : <Button variant="secondary" size="sm" className="lg:min-h-11 lg:px-4 lg:text-sm" disabled={demo.isPending} onClick={() => demo.mutate("add")}>Add demo listings</Button>}
        <span className="hidden lg:contents"><LinkButton href="/admin/listings/import" variant="secondary">Bulk upload</LinkButton><LinkButton href="/admin/listings/new">List a property</LinkButton></span></div>} />
      <button type="button" onClick={() => setAdd(true)} className="fixed bottom-[calc(62px+1rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-cta px-5 font-semibold text-on-cta shadow-pop lg:hidden"><Icon name="plus" />List a property</button>
      <Modal open={add} onClose={() => setAdd(false)} title="List a property" place="bottom">
        <div className="-mx-6 -mb-6 grid">{([["/admin/listings/new", "One property", "Fill in the details step by step."], ["/admin/listings/import", "Bulk upload (Excel)", "Many properties from one sheet, as drafts to check."]] as const).map(([href, t, d]) => (
          <Link key={href} href={href} className="grid gap-0.5 border-t border-line px-6 py-3.5 text-ink no-underline"><b className="font-semibold">{t}</b><span className="text-sm text-muted">{d}</span></Link>
        ))}</div>
      </Modal>
      <KpiRow items={[{ value: count("live"), label: "Live now" }, { value: count("upcoming"), label: "Upcoming" }, { value: count("ended"), label: "Closed" }, { value: count("draft"), label: "Drafts" }, { value: count("soon"), label: "Yet to be scheduled" }, { value: lots.length, label: "Total listings" }]} />
      <div>
        <Toolbar>
          <SearchBox value={q} onChange={setQ} label="Search listings" placeholder="Search by title, area, city or type" />
          <FilterSelect value={status} onChange={setStatus} label="Status" options={[["all", "All statuses"], ["draft", "Draft"], ["soon", "Yet to be scheduled"], ["live", "Live"], ["upcoming", "Upcoming"], ["ended", "Closed"]]} />
          <FilterSelect value={access} onChange={setAccess} label="Access" options={[["all", "Public and private"], ["public", "Public"], ["private", "Private"]]} />
        </Toolbar>
        <DataTable caption="Listings" cols={cols} rows={rows} rowKey={(l) => l.id} pageSize={8} resetKey={`${q}|${status}|${access}`} noun="listings"
          empty={q || status !== "all" || access !== "all" ? "No listings match. Clear the search or a filter." : "No listings yet. List your first property."} />
      </div>
      <Modal open={!!del} onClose={() => setDel(null)} title="Delete this listing?" footer={<><Button variant="secondary" onClick={() => setDel(null)}>Cancel</Button><Button variant="danger" disabled={remove.isPending} onClick={() => del && remove.mutate(del.id)}>Delete listing</Button></>}>
        <p>“{del?.title}” and all of its bids will be removed. This cannot be undone.</p>
      </Modal>
    </Stack>
  );
}
