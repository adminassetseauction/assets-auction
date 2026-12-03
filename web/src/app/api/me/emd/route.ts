import { auth, json } from "@/server/http";
import { myPayments } from "@/server/ops";

// The signed-in bidder's own earnest-money payments and what became of each.
export async function GET(req: Request) {
  const u = await auth(req, "bidder");
  return u instanceof Response ? u : json(await myPayments(u.id));
}
