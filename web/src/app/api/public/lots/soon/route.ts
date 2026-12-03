import { json } from "@/server/http";
import { soonLots } from "@/server/ops";

// Public, no login: the landing page's "Yet to be scheduled" cards. No price, dates or address.
export async function GET() {
  const res = json(await soonLots());
  res.headers.set("Cache-Control", "public, s-maxage=30, stale-while-revalidate=60");
  return res;
}
