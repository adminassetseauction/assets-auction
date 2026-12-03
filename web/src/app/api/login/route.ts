import { body, clientIp, fail, json } from "@/server/http";
import { login } from "@/server/ops";

export async function POST(req: Request) {
  const { username, password, as } = await body<{ username?: string; password?: string; as?: string }>(req);
  const r = await login(String(username ?? ""), String(password ?? ""), clientIp(req), as === "admin" || as === "bidder" ? as : undefined);
  if (r === "locked") return fail("Too many wrong tries. Wait 15 minutes and try again.", 429);
  if (r && "wrong" in r) return fail(`That is ${r.wrong === "admin" ? "an admin" : "a bidder"} login. Use the ${r.wrong === "admin" ? "Admin" : "Bidder"} tab.`, 403);
  if (!r) return fail("Username or password is incorrect. Check them and try again.", 401);
  const opts = `Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
  const h = new Headers();
  h.append("Set-Cookie", `sid=${r.token}; ${opts}`);
  h.append("Set-Cookie", `role=${r.user.role}; ${opts}`);
  return json({ user: r.user }, 200, h);
}
