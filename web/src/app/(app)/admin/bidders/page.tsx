"use client";
import { useState } from "react";
import { AddBidderModal, EmdLedger, VerifiedBidders, Verification } from "@/components/bidders-admin";
import { SalePayments } from "@/components/sales-admin";
import { Count, TabPanel, Tabs, useHashTab } from "@/components/tabs";
import { Button, PageHeader, Stack } from "@/components/ui";
import { useApplications, useEmdPayments, usePeople, useSettlements } from "@/lib/queries";

export default function BiddersPage() {
  const [tab, setTab] = useHashTab(["bidders", "verification", "emd", "sales"], "bidders");
  const [adding, setAdding] = useState(false);
  const { data: apps } = useApplications();
  const { data: people } = usePeople();
  const { data: pay } = useEmdPayments();
  const { data: sales } = useSettlements();
  return (
    <Stack>
      <PageHeader title="Bidders" description="Verify people, issue logins, manage who can bid and track their earnest money." action={<Button id="add-bidder" onClick={() => setAdding(true)}>Add bidder</Button>} />
      <div>
        <Tabs label="Bidders" value={tab} onChange={setTab} tabs={[
          { key: "bidders", label: <>Verified bidders{people ? <span className="ml-1.5 text-muted">{people.length}</span> : null}</> },
          { key: "verification", label: <>Verification<Count n={apps?.length ?? 0} /></> },
          { key: "emd", label: <>EMD payments<Count n={(pay ?? []).filter((p) => p.status === "pending" || p.refund === "due").length} /></> },
          { key: "sales", label: <>Sale payments<Count n={(sales ?? []).filter((s) => s.status === "awaiting_deposit" || s.status === "awaiting_balance").length} /></> },
        ]} />
        <TabPanel id={tab}>
          {tab === "bidders" ? <VerifiedBidders /> : tab === "emd" ? <EmdLedger /> : tab === "sales" ? <SalePayments /> : <Verification onAdd={() => setAdding(true)} />}
        </TabPanel>
      </div>
      <AddBidderModal open={adding} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); setTab("verification"); }} />
    </Stack>
  );
}
