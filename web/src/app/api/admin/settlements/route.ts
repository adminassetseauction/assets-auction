import { auth, json } from "@/server/http";
import { settlements } from "@/server/ops";

// What happens after each auction closes: the winner's 25% deposit, the balance, and defaults.
export async function GET(req: Request) {
  const u = await auth(req, "admin");
  return u instanceof Response ? u : json(await settlements());
}
