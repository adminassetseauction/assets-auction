import { after } from "next/server";
import { auth, cookie, fail } from "@/server/http";
import { sweepSoon } from "@/server/notify";
import { detail, touch, userForToken } from "@/server/ops";

export const dynamic = "force-dynamic";
// The longest a live connection may stay open on Vercel's free plan. The browser reconnects by itself afterwards.
export const maxDuration = 300;
const BEAT_MS = 3000; // each check is a handful of queries per watcher; a faster beat multiplies database load

// Server-Sent Events: a full snapshot of the lot now, and another whenever it changes.
// Instances do not share memory, so each open stream checks the database every few seconds and sends only on change.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await auth(req);
  if (u instanceof Response) return u;
  const id = Number((await ctx.params).id);
  if (!(await detail(u, id))) return fail("Auction not found.", 404);
  after(sweepSoon); // opening a lot page counts as activity too
  const token = cookie(req, "sid"), enc = new TextEncoder();
  let timer: ReturnType<typeof setInterval>, last = "", ticks = 0, busy = false, done = false, count = 0;
  const stream = new ReadableStream({
    start(c) {
      const close = () => { done = true; clearInterval(timer); try { c.close(); } catch { /* already closed */ } };
      const tick = async () => {
        if (busy || done) return;
        busy = true;
        try {
          const cu = await userForToken(token); // a signed-out or disabled user's stream ends here
          if (cu && count++ % 4 === 0) await touch(cu, id); // check in about every 12 seconds
          const d = cu && (await detail(cu, id));
          if (!d) return close();
          const snap = JSON.stringify({ ...d, now: 0 });
          if (snap !== last) { last = snap; c.enqueue(enc.encode(`data: ${JSON.stringify(d)}\n\n`)); }
          else if (++ticks % 15 === 0) c.enqueue(enc.encode(": ping\n\n"));
        } catch { /* a failed check is retried on the next beat */ }
        finally { busy = false; }
      };
      void tick();
      timer = setInterval(tick, BEAT_MS);
      req.signal.addEventListener("abort", close);
    },
    cancel() { done = true; clearInterval(timer); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
