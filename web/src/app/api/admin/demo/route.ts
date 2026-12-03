import { auth, body, fail, json } from "@/server/http";
import { addDemoLots, hideDemoLots } from "@/server/ops";

// Body { action: "add" | "hide" | "show" }. Sample listings only: real ones are never touched. "hide" deletes the samples with their bids; "show" adds fresh ones.
export async function POST(req: Request) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { action } = await body<{ action?: string }>(req);
  if (action === "add") return json({ count: await addDemoLots(u.id) });
  if (action === "hide" || action === "show") return json({ count: await hideDemoLots(action === "hide", u.id) });
  return fail("Choose add, hide or show.");
}
