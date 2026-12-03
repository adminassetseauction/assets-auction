"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pills } from "@/components/filter-panel";
import { Icon } from "@/components/icons";
import { useUi } from "@/components/providers";
import { EmptyState, PageHeader, Stack, StatusBadge, buttonClass, cn } from "@/components/ui";
import { api } from "@/lib/api";
import { enquiryLines } from "@/lib/enquiry";
import { when } from "@/lib/format";
import { useEnquiries } from "@/lib/queries";
import type { Enquiry } from "@/lib/types";

const STATUS: [Enquiry["status"], string][] = [["new", "New"], ["contacted", "Contacted"], ["listed", "Listed"], ["closed", "Closed"]];
// for a buyer, "listed" means a property that fits was found and shared with them
const BUYER_STATUS: [Enquiry["status"], string][] = [["new", "New"], ["contacted", "Contacted"], ["listed", "Matched"], ["closed", "Closed"]];

export default function EnquiriesPage() {
  const { data: all } = useEnquiries();
  const [kind, setKind] = useState<"sell" | "buy">("sell");
  const isBuy = (e: Enquiry) => e.sellerType === "buyer";
  const data = all?.filter((e) => isBuy(e) === (kind === "buy"));
  const fresh = (b: boolean) => all?.filter((e) => isBuy(e) === b && e.status === "new").length || 0;
  const qc = useQueryClient();
  const { toast } = useUi();
  const set = useMutation({
    mutationFn: (v: { id: number; status: string }) => api(`/admin/enquiries/${v.id}`, { method: "PATCH", body: { status: v.status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "enquiries"] }),
    onError: (e) => toast(e instanceof Error ? e.message : "Could not update.", "bad"),
  });
  return (
    <Stack>
      <PageHeader title="Enquiries" description={kind === "sell" ? "Owners and developers who want to sell through Assets eAuction. Call or email them, then mark where it stands." : "Buyers who did not find what they wanted. Call them when a property fits, then mark where it stands."} />
      <Pills value={kind} onPick={(v) => setKind(v as "sell" | "buy")} options={[["sell", `Sellers${fresh(false) ? ` · ${fresh(false)} new` : ""}`], ["buy", `Buyers${fresh(true) ? ` · ${fresh(true)} new` : ""}`]]} />
      {!data ? <div className="h-40 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading enquiries" />
        : !data.length ? <EmptyState title="No enquiries yet">{kind === "sell" ? "Enquiries from the landing page appear here." : "Requests from buyers who found nothing that fits appear here."}</EmptyState>
        : <div className="grid gap-3">{data.map((e) => (
          <article key={e.id} className="grid gap-3 rounded-m border border-line bg-sheet p-3.5 md:grid-cols-[1fr_auto] md:items-start lg:p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><h2 className="text-[17px] lg:text-lg">{e.property}</h2>{e.status === "new" && <StatusBadge kind="warn">New</StatusBadge>}</div>
              <p className="mt-1 text-sm text-muted">{isBuy(e) ? <>Wants it in {e.city} · Budget {e.expectedPrice || "not given"}</> : <>{e.city} · {e.sellerType === "developer" ? (e.company || "Developer or company") : "Private owner"} · Expected {e.expectedPrice || "not given"}</>} · {when(e.submitted)}</p>
              {enquiryLines(e.details ?? {}).length > 0 && <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">{enquiryLines(e.details ?? {}).map(([k, v]) => <div key={k} className="min-w-0"><dt className="inline text-muted">{k}: </dt><dd className="inline font-medium">{v}</dd></div>)}</dl>}
              <p className="mt-2 text-sm"><b>{e.name}</b> · <a href={`tel:${e.phone}`}>{e.phone}</a>{e.email && <> · <a href={`mailto:${e.email}`}>{e.email}</a></>}</p>
              <div className="mt-3 flex gap-2">
                <a href={`tel:${e.phone}`} className={cn(buttonClass("primary", "sm"), "no-underline")}>Call</a>
                <a href={`https://wa.me/91${e.phone.replace(/\D/g, "").slice(-10)}`} target="_blank" rel="noreferrer" className={cn(buttonClass("secondary", "sm"), "no-underline")}><Icon name="file" className="size-3.5" />WhatsApp</a>
              </div>
            </div>
            <div role="group" aria-label={`Status of ${e.property}`} className={cn("border-t border-line pt-3 md:border-0 md:pt-0", set.isPending && "pointer-events-none opacity-60")}>
              <Pills value={e.status} options={isBuy(e) ? BUYER_STATUS : STATUS} onPick={(v) => v !== e.status && set.mutate({ id: e.id, status: v })} />
            </div>
          </article>))}</div>}
    </Stack>
  );
}
