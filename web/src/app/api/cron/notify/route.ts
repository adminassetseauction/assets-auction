import { fail, json } from "@/server/http";
import { sweep } from "@/server/notify";

export const dynamic = "force-dynamic";

// Called on a schedule (Vercel cron sends CRON_SECRET as a bearer token; any other scheduler can send the same header).
// Without CRON_SECRET set nobody can call it, but the sweep still runs about once a minute on ordinary page loads.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return fail("Not allowed.", 401);
  await sweep();
  return json({ ok: true });
}
