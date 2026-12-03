import { json } from "@/server/http";
import { publicLots } from "@/server/ops";

// Public, no login: the landing page's example of what is on offer. Only public, published, still-open listings, and no bidder or address detail.
export async function GET() {
  const res = json(await publicLots());
  res.headers.set("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60");
  return res;
}
