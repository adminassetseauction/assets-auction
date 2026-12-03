import { after } from "next/server";
import { auth, json } from "@/server/http";
import { lots } from "@/server/ops";
import { sweepSoon } from "@/server/notify";

export async function GET(req: Request) {
  const u = await auth(req);
  if (u instanceof Response) return u;
  // No scheduler needed to start with: someone browsing the list triggers the reminder sweep, at most once a minute.
  after(sweepSoon);
  return json(await lots(u));
}
