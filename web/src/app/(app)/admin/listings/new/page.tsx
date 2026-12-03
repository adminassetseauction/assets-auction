import { ListingForm } from "@/components/listing-form";
import { PageHeader, Stack } from "@/components/ui";

export default function NewListing() {
  return (
    <Stack>
      <PageHeader title="List a property" description="Bidders see the listing as soon as you publish it." />
      <ListingForm />
    </Stack>
  );
}
