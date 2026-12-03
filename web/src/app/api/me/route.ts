import { auth, json } from "@/server/http";
import { profile } from "@/server/ops";

export async function GET(req: Request) {
  const u = await auth(req);
  return u instanceof Response ? u : json(await profile(u.id));
}
