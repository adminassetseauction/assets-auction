import type { Metadata } from "next";
import { inrShort } from "@/lib/format";
import { publicLot } from "@/server/ops";

// The lot page draws itself in the browser; this sets its title, description and share card on the server,
// so search results and shared links name the property. The one address is /auctions/[id] (see proxy.ts).
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const l = await publicLot(Number((await params).id)).catch(() => undefined);
  if (!l) return { title: "Auction not found", robots: { index: false } };
  const where = [l.city, l.state].filter(Boolean).join(", ");
  const description = `${l.type} in ${where}. ${l.highest ? "Highest bid" : "Starting price"} ${inrShort(l.highest ?? l.base)}. Live e-auction for verified bidders.`;
  const photo = l.media.find((m) => m.type === "photo")?.url;
  const url = `/auctions/${l.id}`;
  return { title: `${l.title}, ${l.city}`, description, alternates: { canonical: url }, openGraph: { title: l.title, description, url, type: "website", images: photo ? [photo] : undefined } };
}

export default function LotLayout({ children }: { children: React.ReactNode }) {
  return children;
}
