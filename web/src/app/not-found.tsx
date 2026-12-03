import { EmptyState, LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper p-4 text-ink">
      <EmptyState title="Page not found" action={<LinkButton href="/">Go to home</LinkButton>}>The link may be old, or the page has moved.</EmptyState>
    </main>
  );
}
