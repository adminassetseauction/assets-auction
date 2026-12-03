import { after } from "next/server";
import { auth, body, fail, json } from "@/server/http";
import { notifySaved } from "@/server/notify";
import { deleteLot, invitedProblem, setAnnounced, updateLot } from "@/server/ops";
import { parseLotInput } from "@/server/validate";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const r = parseLotInput(await body(req));
  if ("errors" in r) return fail("Check the highlighted fields.", 400, { fieldErrors: r.errors });
  const id = Number((await ctx.params).id);
  const bad = await invitedProblem(r.input.invited, id);
  if (bad) return fail(bad, 400, { fieldErrors: { invited: bad } });
  const l = await updateLot(id, r.input, u.id);
  if (l === "past") return fail("Set a closing time in the future before publishing.", 400, { fieldErrors: { end: "Closing time must be in the future." } });
  if (l === "locked") return fail("Bidding or payments have started, so the price, bid step and visibility can no longer change. Once bids are placed, only the closing time can move, and only while the auction is running.", 409);
  // A saved-search email goes out once per bidder per lot, so calling this on every save of a not-yet-open lot is safe.
  if (typeof l === "object" && l && !l.draft && l.start > Date.now()) after(() => notifySaved(l.id));
  return l ? json(l) : fail("Auction not found.", 404);
}

/** Show a draft on the landing page as "Yet to be scheduled", take it off, or bring back a closed listing that had no bids. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const { announced } = ((await body(req)) ?? {}) as { announced?: unknown };
  if (typeof announced !== "boolean") return fail("Say whether to show this listing.", 400);
  const l = await setAnnounced(Number((await ctx.params).id), announced, u.id);
  if (typeof l === "string") return fail(l, 409);
  return l ? json(l) : fail("Auction not found.", 404);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req, "admin");
  if (u instanceof Response) return u;
  const r = await deleteLot(Number((await ctx.params).id), u.id);
  if (r === "kept") return fail("This auction has bids or payments on record, so it cannot be deleted.", 409);
  return r ? json({ ok: true }) : fail("Auction not found.", 404);
}
