"use client";
import Link from "next/link";
import { lotStatus } from "@/lib/auction";
import { left } from "@/lib/format";
import { useApplications, useEmdPayments, useEnquiries, useSettlements } from "@/lib/queries";
import type { LotSummary } from "@/lib/types";
import { cn } from "@/components/ui";

const ago = (ms: number) => (ms < 3_600_000 ? "under an hour" : ms < 86_400_000 ? `${Math.floor(ms / 3_600_000)} h` : `${Math.floor(ms / 86_400_000)} d`);

/** What the admin has to act on today, most urgent first. Each tile opens the page where it gets done. */
export function AdminQueue({ lots, now }: { lots: LotSummary[]; now: number }) {
  const { data: apps } = useApplications(), { data: pay } = useEmdPayments(), { data: enq } = useEnquiries(), { data: sales } = useSettlements();
  const midnight = new Date(now).setHours(24, 0, 0, 0);
  const oldest = (xs: number[]) => (xs.length ? `Oldest: ${ago(now - Math.min(...xs))}` : "");
  const openApps = (apps ?? []).filter((a) => a.status === "open");
  const emd = (pay ?? []).filter((p) => p.status === "pending");
  const fresh = (enq ?? []).filter((e) => e.status === "new");
  const owed = (sales ?? []).filter((s) => s.status === "awaiting_deposit" || s.status === "awaiting_balance");
  const dueNext = Math.min(...owed.map((s) => s.balanceDueAt ?? s.depositDueAt));
  const today = lots.filter((l) => lotStatus(l, now) === "live" && l.end <= midnight).sort((a, b) => a.end - b.end);

  const tiles = [
    { n: openApps.length, label: "Verifications waiting", note: oldest(openApps.map((a) => a.submitted)), href: "/admin/verification" },
    { n: emd.length, label: "EMD to confirm", note: oldest(emd.map((p) => p.at)), href: "/admin/bidders" },
    { n: fresh.length, label: "New enquiries", note: oldest(fresh.map((e) => e.submitted)), href: "/admin/enquiries" },
    { n: owed.length, label: "Sale payments awaiting", note: owed.length ? (dueNext < now ? "Overdue" : `Next due in ${left(dueNext - now)}`) : "", href: "/admin/bidders" },
    { n: today.length, label: "Closing today", note: today.length ? `Next: ${left(today[0].end - now)}` : "", href: "#auctions" },
  ].sort((a, b) => Number(!!b.n) - Number(!!a.n));

  return (
    <section aria-label="Needs attention" className="-mx-4 flex gap-2 overflow-x-auto px-4 md:-mx-8 md:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-3 lg:px-0 xl:grid-cols-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tiles.map((t) => (
        <Link key={t.label} href={t.href} className={cn("grid w-[140px] shrink-0 content-start gap-0.5 rounded-m border p-3 no-underline lg:w-auto lg:p-4", t.n ? "border-live bg-leaf-soft" : "border-line bg-sheet text-muted")}>
          <b className="font-display text-[26px] font-normal leading-none text-ink lg:text-4xl">{t.n}</b>
          <span className="text-[13px] font-medium leading-snug lg:text-sm">{t.label}</span>
          <small className="text-xs text-muted">{t.n ? t.note : "All clear"}</small>
        </Link>
      ))}
    </section>
  );
}
