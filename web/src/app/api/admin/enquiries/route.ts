import { auth, json } from "@/server/http";
import { enquiries } from "@/server/ops";

export async function GET(req: Request) {
  const u = await auth(req, "admin");
  return u instanceof Response ? u : json(await enquiries());
}
