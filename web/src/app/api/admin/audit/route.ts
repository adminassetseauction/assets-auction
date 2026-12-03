import { auth, json } from "@/server/http";
import { auditTrail } from "@/server/ops";

// The latest 200 admin actions, newest first.
export async function GET(req: Request) {
  const u = await auth(req, "admin");
  return u instanceof Response ? u : json(await auditTrail());
}
