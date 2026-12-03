"use client";
import { Button, EmptyState } from "@/components/ui";

// Catches a crash in any page below the root layout, so a visitor sees a way back instead of a blank screen.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper p-4 text-ink">
      <EmptyState title="Something went wrong" action={<Button onClick={() => retry()}>Try again</Button>}>This page hit an error. Try again, or reload.</EmptyState>
    </main>
  );
}
