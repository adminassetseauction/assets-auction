import { after } from "next/server";
import { auth, body, fail, json } from "@/server/http";
import { notifySaved } from "@/server/notify";
import { createLot, invitedProblem } from "@/server/ops";
import { parseLotInput } from "@/server/validate";

export async function POST(req: Request) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const r = parseLotInput(await body(req));
  if ("errors" in r) return fail("Check the highlighted fields.", 400, { fieldErrors: r.errors });
  const bad = await invitedProblem(r.input.invited);
  if (bad) return fail(bad, 400, { fieldErrors: { invited: bad } });
  const lot = await createLot(r.input, u.id);
  if (!lot.draft) after(() => notifySaved(lot.id));
  return json(lot);
}
