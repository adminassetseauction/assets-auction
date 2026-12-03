import { expect, test, type Page } from "@playwright/test";
import { open, resetDemo, type Who } from "./helpers";

// The one type scale (root 16px x the sizes in globals.css). Nothing on screen may use another size.
const SCALE = [0.8, 0.875, 1, 1.25, 1.563, 1.953, 2.441, 3.052].map((r) => +(r * 16).toFixed(2));
const FAMILIES = /Figtree|Newsreader|ui-monospace|Cascadia|Consolas|monospace/;

const PAGES: { path: string; who: Who }[] = [
  { path: "/login", who: null },
  { path: "/get-verified", who: null },
  { path: "/", who: "bidder1024" },
  { path: "/auctions/101", who: "bidder1024" },
  { path: "/auctions/103", who: "bidder1024" },
  { path: "/my-bids", who: "bidder1024" },
  { path: "/profile", who: "bidder1024" },
  { path: "/", who: "admin" },
  { path: "/admin/listings", who: "admin" },
  { path: "/admin/listings/new", who: "admin" },
  { path: "/admin/bidders#verification", who: "admin" },
  { path: "/admin/bidders", who: "admin" },
  { path: "/admin/enquiries", who: "admin" },
];

/** Every element that has its own text, described by its class list and computed text style. */
async function collect(page: Page) {
  return page.evaluate(() => {
    const out: { key: string; style: string; size: number; family: string; text: string }[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (el.closest("script, style, svg, .scene, [data-nextjs-dialog], nextjs-portal, #__next-route-announcer__")) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!own) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const family = cs.fontFamily;
      out.push({ key: `${el.tagName}.${el.getAttribute("class") ?? ""}`, style: `${parseFloat(cs.fontSize).toFixed(2)}|${cs.fontWeight}|${cs.fontStyle}|${family.split(",")[0].replace(/__|_[a-f0-9]{6,}/g, "").trim()}`, size: parseFloat(cs.fontSize), family, text: (el.textContent ?? "").trim().slice(0, 30) });
    }
    return out;
  });
}

test.beforeAll(async ({ browser }) => { await resetDemo(browser); });

for (const p of PAGES) {
  test(`type: ${p.path} as ${p.who ?? "visitor"} uses the one scale and the same style in both themes`, async ({ browser }) => {
    const seen: Record<string, Map<string, Set<string>>> = {};
    for (const theme of ["light", "dark"] as const) {
      const { ctx, page } = await open(browser, p.who, theme);
      for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(p.path, { waitUntil: "networkidle" });
        await page.waitForTimeout(300);
        const items = await collect(page);
        expect(items.length, `${p.path}: the check found almost no text, so it proves nothing`).toBeGreaterThan(12);
        const bad = items.filter((i) => !i.key.startsWith("CODE") && !SCALE.some((s) => Math.abs(s - i.size) < 0.05));
        expect(bad.map((i) => `${i.size}px "${i.text}" (${i.key.slice(0, 60)})`), `${p.path} ${theme} ${width}px: sizes outside the scale`).toEqual([]);
        const fonts = items.filter((i) => !FAMILIES.test(i.family));
        expect(fonts.map((i) => `${i.family} "${i.text}"`), `${p.path} ${theme} ${width}px: unexpected font`).toEqual([]);
        if (width === 1280) {
          const m = new Map<string, Set<string>>();
          for (const i of items) (m.get(i.key) ?? m.set(i.key, new Set()).get(i.key)!).add(i.style);
          seen[theme] = m;
        }
      }
      await ctx.close();
    }
    // the same element must be the same size, weight, slant and typeface in light and dark
    const diffs: string[] = [];
    for (const [key, styles] of seen.light) {
      const dark = seen.dark.get(key);
      if (!dark) continue; // element only exists in one theme's data (for example a different countdown value)
      const a = [...styles].sort().join(" ; "), b = [...dark].sort().join(" ; ");
      if (a !== b) diffs.push(`${key.slice(0, 70)}\n    light: ${a}\n    dark:  ${b}`);
    }
    expect(diffs, `${p.path}: text styles differ between themes`).toEqual([]);
  });
}
