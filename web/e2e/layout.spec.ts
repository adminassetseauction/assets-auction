import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { open, resetDemo, type Who } from "./helpers";

const PAGES: { path: string; who: Who; shell: boolean }[] = [
  { path: "/login", who: null, shell: false },
  { path: "/get-verified", who: null, shell: false },
  { path: "/", who: "bidder1024", shell: true },
  { path: "/auctions/101", who: "bidder1024", shell: true },
  { path: "/auctions/103", who: "bidder1024", shell: true },
  { path: "/auctions/104", who: "bidder1024", shell: true },
  { path: "/my-bids", who: "bidder1024", shell: true },
  { path: "/profile", who: "bidder1024", shell: true },
  { path: "/profile", who: "admin", shell: true },
  { path: "/", who: "admin", shell: true },
  { path: "/admin/listings", who: "admin", shell: true },
  { path: "/admin/listings/new", who: "admin", shell: true },
  { path: "/admin/listings/102/edit", who: "admin", shell: true },
  { path: "/admin/bidders#verification", who: "admin", shell: true },
  { path: "/admin/bidders", who: "admin", shell: true },
  { path: "/admin/enquiries", who: "admin", shell: true },
  { path: "/auctions/101", who: "admin", shell: true },
];
const WIDTHS = [375, 768, 1024, 1440];

test.beforeAll(async ({ browser }) => { await resetDemo(browser); });

for (const theme of ["light", "dark"] as const) {
  for (const p of PAGES) {
    test(`layout and accessibility: ${p.path} as ${p.who ?? "visitor"} (${theme})`, async ({ browser }) => {
      const { ctx, page } = await open(browser, p.who, theme);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && !/fonts\.g|ERR_|favicon/.test(m.text()) && errors.push(m.text()));
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto(p.path, { waitUntil: "networkidle" });
        await page.waitForTimeout(400);

        // 1. nothing is wider than the screen
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(over, `${p.path} at ${w}px scrolls sideways by ${over}px`).toBeLessThanOrEqual(0);

        // 2. one shared left edge: the logo, the page title and the content all start at the same x
        if (p.shell) {
          const logo = await page.locator("header a").first().boundingBox();
          const h1 = await page.locator("main h1").first().boundingBox();
          expect(Math.abs(logo!.x - h1!.x), `${p.path} at ${w}px: title is not aligned with the header`).toBeLessThanOrEqual(1);
        }
        // 3. nothing escapes its panel horizontally
        const escaped = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((el) => {
          if (el.closest(".overflow-x-auto, .overflow-y-auto, svg")) return false;
          const r = el.getBoundingClientRect(), pr = el.parentElement?.getBoundingClientRect();
          return !!pr && r.width > 0 && r.right > pr.right + 1 && getComputedStyle(el.parentElement!).overflow === "visible" && r.right > innerWidth;
        }).length);
        expect(escaped, `${p.path} at ${w}px has ${escaped} elements past the screen edge`).toBe(0);

        // accessibility once per page, at the tablet width
        if (w === 768) {
          const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
          const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
          expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `${p.path} accessibility`).toEqual([]);
        }
      }
      expect(errors, "console errors").toEqual([]);
      await ctx.close();
    });
  }
}
