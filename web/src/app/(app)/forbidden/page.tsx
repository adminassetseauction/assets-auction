import Link from "next/link";
import { EmptyState, LinkButton } from "@/components/ui";

const WHO = { admin: "admins", bidder: "bidders" } as const;

// The proxy rewrites wrong-role requests here, so the person sees a reason instead of a blank page.
export default async function Forbidden({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const { need } = await searchParams;
  const who = WHO[need as keyof typeof WHO] ?? "other accounts";
  return (
    <EmptyState title={`This page is for ${who}`} action={<LinkButton href="/" variant="secondary">Back to auctions</LinkButton>}>
      You are signed in with a different kind of account. <Link href="/login" className="underline">Log in with another account</Link> to open it.
    </EmptyState>
  );
}
