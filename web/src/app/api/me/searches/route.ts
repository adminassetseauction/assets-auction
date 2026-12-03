import { auth, body, fail, json } from "@/server/http";
import { saveSearch, savedSearches } from "@/server/ops";

export async function GET(req: Request) {
  const u = await auth(req, "bidder");
  return u instanceof Response ? u : json(await savedSearches(u.id));
}

export async function POST(req: Request) {
  const u = await auth(req, "bidder");
  if (u instanceof Response) return u;
  const r = await saveSearch(u.id, await body(req));
  return typeof r === "string" ? fail(r) : json(r);
}
