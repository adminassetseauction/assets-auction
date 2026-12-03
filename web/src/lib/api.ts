import { ApiError } from "./types";

/** Every call to the server goes through here: JSON in, JSON out, cookie session, errors as ApiError. */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: { "Content-Type": "application/json" },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !location.pathname.startsWith("/login")) {
      // A full page load on purpose: it clears every cached query from the signed-out session.
      // An expired session's cookie was just cleared, so reloading lets the proxy choose: the public page at / and
      // /auctions/[id], the login page anywhere else.
      if (data.expired) location.reload();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      else window.location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    }
    throw new ApiError(data.error ?? "Something went wrong. Try again.", res.status, { fieldErrors: data.fieldErrors, min: data.min });
  }
  return data as T;
}
