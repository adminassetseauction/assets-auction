import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SwipeGallery } from "@/components/gallery";
import { FactTiles, FeatureTiles } from "@/components/feature-tiles";
import { Icon } from "@/components/icons";
import { TYPE_EN } from "@/components/lang-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { LinkButton, StatusBadge } from "@/components/ui";
import { soonLot } from "@/server/ops";

export const dynamic = "force-dynamic"; // a listing the admin hides or schedules must leave this address at once

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await soonLot(Number((await params).id));
  if (!l) return { title: "Auction not found", robots: { index: false } };
  const description = `${TYPE_EN[l.type] ?? l.type} in ${[l.city, l.state].filter(Boolean).join(", ")}. Auction yet to be scheduled.`;
  return { title: `${l.title}, ${l.city}`, description, alternates: { canonical: `/upcoming/${l.id}` }, openGraph: { title: l.title, description, type: "website", images: l.media.filter((m) => m.type === "photo").slice(0, 1).map((m) => m.url) } };
}

/** An announced listing: photos and description only. It has no price or date yet, and no bidding. Once scheduled, its address is /auctions/[id]. */
export default async function SoonLotPage({ params }: Props) {
  const { id } = await params;
  const l = await soonLot(Number(id));
  if (!l) redirect(`/auctions/${id}`);
  return (
    <div className="min-h-dvh bg-paper pb-8 text-ink">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-line bg-paper/95 px-1.5 backdrop-blur md:px-4">
        <Link href="/" aria-label="Back to auctions" className="grid size-11 shrink-0 place-items-center rounded-full text-ink"><Icon name="back" className="size-6" /></Link>
        <span className="mr-auto min-w-0 truncate font-semibold">{l.title}</span>
        <ThemeToggle />
      </header>
      <main className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5">
        <SwipeGallery lot={l} />
        <div className="grid justify-items-start gap-2 px-4">
          <StatusBadge kind="upcoming">Yet to be scheduled</StatusBadge>
          <h1 className="text-[22px] leading-tight lg:text-3xl">{l.title}</h1>
          <p className="text-sm text-muted">{[TYPE_EN[l.type] ?? l.type, [l.city, l.state].filter(Boolean).join(", ")].filter(Boolean).join(" | ")}</p>
        </div>
        {l.description && <p className="max-w-[68ch] whitespace-pre-line px-4">{l.description}</p>}
        <FactTiles facts={l.facts} className="mx-4" />
        <FeatureTiles items={l.amenities} className="mx-4" />
        <div className="mx-4 grid justify-items-start gap-3 rounded-m bg-leaf-soft p-4 text-sm">
          <p>The auction date, starting price and earnest money will be published here once this property is scheduled. Only verified bidders can bid.</p>
          <LinkButton href="/get-verified">Get verified</LinkButton>
        </div>
      </main>
    </div>
  );
}
