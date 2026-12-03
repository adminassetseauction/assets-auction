# Frontend guidelines for this project

What every frontend developer on 360watts Auctions follows, taken from official standards and checked against this codebase. "Enforced" means a test or lint rule fails when it is broken; "Review" means a person has to check it.

## 1. Accessibility (WCAG 2.2, level AA)

Source: [W3C: What's new in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/). WCAG 2.2 adds nine criteria and removes 4.1.1 Parsing. The level AA additions are 2.4.11, 2.5.7, 2.5.8 and 3.3.8.

| Rule | What it means here | How |
|---|---|---|
| Text contrast 4.5:1, borders and focus rings 3:1 (1.4.3, 1.4.11) | Use only the colour tokens; both themes must pass | Enforced (axe in `e2e/layout.spec.ts`) |
| Keyboard use and visible focus (2.1.1, 2.4.7) | Every control reachable by Tab; ink focus ring on everything | Enforced (flow tests: focus kept during ticks, dialog returns focus, tab arrow keys) |
| Focus Not Obscured, 2.4.11 | A focused control must not hide behind the sticky header or the phone bid bar | `scroll-padding-top` set in `globals.css`; Review on new sticky elements |
| Target Size, 2.5.8 (24 × 24 px minimum) | Our controls are 44 × 44 px | Review |
| Dragging Movements, 2.5.7 | Nothing here needs dragging; keep it that way, or add a button alternative | Review |
| Accessible Authentication, 3.3.8 | Login must allow password managers and paste; no puzzles or memory tests | Built (`autocomplete` on both fields, show/hide password) |
| Redundant Entry, 3.3.7 and Consistent Help, 3.2.6 (level A) | Do not ask for the same data twice; keep help links in the same place | Review |
| Names and labels | Every input has a visible label; icon-only buttons have `aria-label`; errors appear next to the field with `role="alert"` | Built into `Field`; axe |
| Motion | Honour `prefers-reduced-motion` | Built in `globals.css` |
| Screen-reader updates | Announce only meaningful changes (outbid, closing soon), never the clock tick | Built (`announce`) |

Automated tools catch only part of this. Do a manual keyboard pass on every new screen.

## 2. Performance (Core Web Vitals)

Source: [web.dev: Web Vitals](https://web.dev/articles/vitals). Good means, at the 75th percentile of real visits: **LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.**

- Reserve space for anything that loads later (images, skeletons) so the page does not jump (CLS). Loading states use fixed-height skeletons.
- Keep the main thread free: no heavy work in render, one shared 1-second clock (`useNow`), no whole-page redraws on a tick.
- Load fonts through `next/font` (self-hosted, no layout shift). Keep to two families.
- Send as little JavaScript as possible; do not add a library for something the platform does (dialog, tabs, select, dates).
- Real photos must be sized, lazy-loaded below the fold, and served as WebP or AVIF when they replace the line drawings.
- Review: measure LCP, INP and CLS on a mid-range phone before release. The test suite does not yet measure speed.

## 3. Security (client side)

Source: [OWASP: Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html).

- Treat all data as text. Let React escape it. Never build HTML from user data; avoid `dangerouslySetInnerHTML`. Today it is used only for fixed drawings and the theme script, which contain no user data. Keep it that way.
- If users ever author HTML, sanitise it first with a maintained library such as DOMPurify.
- Sessions live in `HttpOnly`, `SameSite=Lax` cookies, never in `localStorage`. JSON-only API bodies and `SameSite` give basic CSRF protection; the real backend should add a CSRF token or Origin check for state-changing requests.
- Follow the redirect rule used on login: only same-site paths after sign-in (no `//` or full URLs).
- A Content Security Policy is a second line of defence, not the first. It is **not set yet**: add it with nonces when the real backend and hosting exist (Next.js needs nonces for its inline scripts).
- Add the `Secure` cookie flag and standard security headers (`X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`) at deployment.
- Never trust the browser for rules: bid limits, roles and prices are checked on the server (the Postgres backend does this, including hiding bidder-restricted fields).

## 4. Code and design consistency

- **One type scale, two typefaces, same in both themes.** Enforced by `e2e/typography.spec.ts`: every text size must be on the scale, every typeface one of Newsreader, Figtree or the monospace stack, and every element must have the same size, weight and face in light and dark.
- **One layout.** Pages use `Container`, `PageHeader`, `Stack`, `Panel`, `DataTable` and `Field`; spacing uses the 4 px scale. Enforced by the layout test (no sideways scroll, shared left edge) at 375, 768, 1024 and 1440 px.
- **Colours come from tokens** (`bg-paper`, `text-muted`, …), never raw hex values in components.
- **Semantic HTML first:** real `button`, `a`, `label`, `table`, `dialog`. Only add ARIA when no native element does the job.
- **Server state in one place:** TanStack Query for data, the URL for tab and filter state, no global store.
- **Types and validation:** TypeScript strict, one Zod schema per form, the same rules re-checked on the server.
- **Errors say what to do.** Plain language, next to the field, no apologies. Empty states point to the next action.
- **Tests:** a new screen needs a layout/accessibility entry; new behaviour needs a flow test; new money or bid logic needs a unit test.

## 5. Before a change is merged

1. `npm run typecheck`, `npm run lint`, `npm test`, `npm run e2e` all pass.
2. Keyboard-only pass on the new screen, in light and dark.
3. Checked at 375 px and 1440 px.
4. No new dependency unless the platform cannot do it.
5. Anything sticky or fixed has been checked against Focus Not Obscured.
