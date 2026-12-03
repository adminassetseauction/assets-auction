import { cookie, json } from "@/server/http";
import { logout } from "@/server/ops";

export async function POST(req: Request) {
  await logout(cookie(req, "sid"));
  const h = new Headers();
  h.append("Set-Cookie", "sid=; Path=/; Max-Age=0");
  h.append("Set-Cookie", "role=; Path=/; Max-Age=0");
  return json({}, 200, h);
}
