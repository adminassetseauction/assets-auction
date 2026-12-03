"use client";
import { use } from "react";
import { ListingForm } from "@/components/listing-form";
import { EmptyState, LinkButton, PageHeader, Stack } from "@/components/ui";
import { useLots } from "@/lib/queries";

export default function EditListing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: lots } = useLots();
  if (!lots) return <div className="h-96 animate-pulse rounded-m border border-line bg-sheet" aria-label="Loading listing" />;
  const lot = lots.find((l) => l.id === Number(id));
  if (!lot) return <EmptyState title="Listing not found" action={<LinkButton href="/admin/listings" variant="secondary">Back to listings</LinkButton>}>It may have been deleted.</EmptyState>;
  return (
    <Stack>
      <PageHeader title="Edit listing" description={lot.title} />
      <ListingForm lot={lot} />
    </Stack>
  );
}
