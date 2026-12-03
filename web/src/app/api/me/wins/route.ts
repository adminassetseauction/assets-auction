import { auth, json } from "@/server/http";
import { myWins } from "@/server/ops";

// The signed-in bidder's own won auctions and what is owed on each.
export async function GET(req: Request) {
  const u = await auth(req, "bidder");
  return u instanceof Response ? u : json(await myWins(u.id));
}
