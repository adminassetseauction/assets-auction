import type { Browser, BrowserContext, Page } from "@playwright/test";

export type Who = "bidder1024" | "bidder1031" | "admin" | null;

/** A fresh browser context, signed in through the real login API, with the theme preset. */
export async function open(browser: Browser, who: Who, theme: "light" | "dark" = "light", width = 1280): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, baseURL: "http://localhost:3200" });
  if (who) {
    const r = await ctx.request.post("/api/login", { data: { username: who, password: "demo1234" } });
    if (!r.ok()) throw new Error(`login failed for ${who}`);
  }
  await ctx.addInitScript((t) => { try { if (!localStorage.getItem("theme")) localStorage.setItem("theme", t); } catch { /* ignore */ } }, theme);
  return { ctx, page: await ctx.newPage() };
}

export const resetDemo = (browser: Browser) => browser.newContext().then(async (c) => { await c.request.post("http://localhost:3200/api/dev/reset"); await c.close(); });
