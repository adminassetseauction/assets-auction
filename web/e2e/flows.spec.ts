import { expect, test } from "@playwright/test";
import { open, resetDemo } from "./helpers";

test.beforeEach(async ({ browser }) => { await resetDemo(browser); });

test("login: wrong password shows an error, right one lands on the role's home", async ({ browser }) => {
  const { ctx, page } = await open(browser, null);
  await page.goto("/login");
  await page.getByLabel("Username").fill("bidder1024");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("form [role=alert]")).toContainText("incorrect");
  await page.getByLabel("Password").fill("demo1234");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await ctx.close();
});

test("a logged-out visitor is sent to log in and returns to the page they wanted", async ({ browser }) => {
  const { ctx, page } = await open(browser, null);
  await page.goto("/my-bids");
  await expect(page).toHaveURL(/\/login\?next=%2Fmy-bids/);
  await page.getByLabel("Username").fill("bidder1024");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/my-bids");
  await ctx.close();
});

test("role guards show a clear message", async ({ browser }) => {
  const b = await open(browser, "bidder1024");
  await b.page.goto("/admin/bidders");
  await expect(b.page.getByRole("heading", { name: "This page is for admins" })).toBeVisible();
  const a = await open(browser, "admin");
  await a.page.goto("/my-bids");
  await expect(a.page.getByRole("heading", { name: "This page is for bidders" })).toBeVisible();
  await b.ctx.close(); await a.ctx.close();
});

test("theme choice survives a reload", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024", "light");
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await ctx.close();
});

test("bidding: place a bid, see it everywhere, and the leader cannot bid against themselves", async ({ browser }) => {
  const bidder = await open(browser, "bidder1024");
  const admin = await open(browser, "admin");
  await bidder.page.goto("/auctions/102");
  await admin.page.goto("/auctions/102");
  await expect(bidder.page.getByText("You have been outbid")).toBeVisible();

  await bidder.page.locator("#bid-button").click();
  const confirm = bidder.page.getByRole("dialog");
  await expect(confirm).toContainText("Confirm your bid");
  const amount = (await confirm.locator("div.font-display").innerText()).trim();
  await confirm.getByRole("button", { name: "Confirm bid" }).click();
  await expect(bidder.page.getByText("You are the highest bidder", { exact: true })).toBeVisible();
  await expect(bidder.page.locator("#bid-button")).toBeDisabled();
  // the admin's page updates by itself, with no reload
  await expect(admin.page.locator("#bid-panel b").first()).toHaveText(amount, { timeout: 5000 });
  await bidder.ctx.close(); await admin.ctx.close();
});

test("bidding: the stepper moves in whole steps and cannot go below the minimum", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024");
  await page.goto("/auctions/102");
  const out = page.locator("#bid-panel output");
  const min = await out.innerText();
  await expect(page.getByRole("button", { name: /Lower bid/ })).toBeDisabled();
  await page.getByRole("button", { name: /Raise bid/ }).click();
  expect(await out.innerText()).not.toBe(min);
  await page.getByRole("button", { name: /Lower bid/ }).click();
  expect(await out.innerText()).toBe(min);
  await ctx.close();
});

test("bidding: keyboard focus stays put while the clock ticks", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024");
  await page.goto("/auctions/102");
  await page.getByRole("button", { name: /Raise bid/ }).focus();
  await page.waitForTimeout(2500);
  await expect(page.getByRole("button", { name: /Raise bid/ })).toBeFocused();
  await ctx.close();
});

test("bidding: the confirm dialog traps focus, closes with Esc and returns focus to the Bid button", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024");
  await page.goto("/auctions/102");
  await page.locator("#bid-button").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator("#bid-button")).toBeFocused();
  await ctx.close();
});

test("earnest money: a bad UTR shows an inline error, Enter submits a good one, then the gate says pending", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024");
  await page.goto("/auctions/103");
  await page.getByRole("button", { name: "Pay earnest money to bid" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("UTR number").fill("123");
  await page.keyboard.press("Enter");
  await expect(dlg.getByRole("alert")).toContainText("12 to 30 character");
  await dlg.getByLabel("UTR number").fill("HDFCR52025100899999");
  await page.keyboard.press("Enter");
  await expect(page.getByText("being verified")).toBeVisible();
  await ctx.close();
});

test("earnest money: when the admin confirms it, the bidder can bid", async ({ browser }) => {
  const bidder = await open(browser, "bidder1024");
  await bidder.page.goto("/auctions/104"); // payment already pending for this lot
  await expect(bidder.page.getByText("being verified")).toBeVisible();
  const admin = await open(browser, "admin");
  await admin.page.goto("/admin/bidders");
  await admin.page.getByRole("row", { name: /Priya Raman/ }).getByRole("button", { name: "Details" }).click();
  await admin.page.getByRole("tab", { name: /Payments/ }).click();
  await admin.page.getByRole("dialog").getByRole("button", { name: "Mark received" }).click();
  const txn = admin.page.getByRole("dialog").last(); // how it was paid, and the reference the bidder gave
  await txn.getByLabel("How was it paid?").selectOption("transfer");
  await txn.getByRole("button", { name: "Mark received" }).click();
  await expect(bidder.page.locator("#bid-button")).toBeVisible({ timeout: 5000 });
  await bidder.ctx.close(); await admin.ctx.close();
});

test("admin: approve needs every check; approving shows the login once", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin");
  await page.goto("/admin/bidders#verification");
  const blocked = page.locator("section", { hasText: "Meera Pillai" }).getByRole("button", { name: "Approve and issue login" });
  await expect(blocked).toBeDisabled();
  const pending = page.locator("section", { hasText: "Harish Kumar" }).getByRole("button", { name: "Approve and issue login" });
  await expect(pending).toBeDisabled();
  await page.locator("section", { hasText: "Suresh Babu" }).getByRole("button", { name: "Approve and issue login" }).click();
  await expect(page.getByRole("dialog")).toContainText("Username");
  await expect(page.getByRole("dialog")).toContainText("shown only once");
  await ctx.close();
});

test("admin: listing form shows inline errors, then publishes", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin");
  await page.goto("/admin/listings/new");
  await page.getByRole("button", { name: "Save as draft" }).click(); // price and times are not given yet, so it is a draft
  await expect(page.getByText("Enter a title for the listing.")).toBeVisible();
  await page.getByLabel("Title").fill("2 BHK flat, Anna Nagar");
  await page.getByLabel("District", { exact: true }).fill("Chennai");
  await page.getByLabel("State", { exact: true }).fill("Tamil Nadu");
  await page.getByLabel("Address").fill("12 Second Avenue, Anna Nagar");
  await page.getByLabel("Starting price (₹)").fill("12500000");
  await expect(page.getByText("one crore twenty-five lakh")).toBeVisible();
  await page.getByLabel("Bidding opens").fill("2030-01-01T10:00");
  await page.getByLabel("Bidding closes").fill("2029-12-31T10:00");
  await page.getByRole("button", { name: "Publish listing" }).click();
  await expect(page.getByText("Closing time must be after the opening time.")).toBeVisible();
  await page.getByLabel("Bidding closes").fill("2030-01-02T10:00");
  await page.getByRole("button", { name: "Publish listing" }).click();
  await expect(page).toHaveURL("/admin/listings");
  await page.getByRole("searchbox", { name: "Search listings" }).fill("Anna Nagar"); // the table pages at eight rows
  await expect(page.getByText("2 BHK flat, Anna Nagar")).toBeVisible();
  await ctx.close();
});

test("admin: disabling a bidder signs them out immediately", async ({ browser }) => {
  const bidder = await open(browser, "bidder1031");
  await bidder.page.goto("/");
  const admin = await open(browser, "admin");
  await admin.page.goto("/admin/bidders");
  await admin.page.getByRole("row", { name: /bidder1031/ }).getByRole("button", { name: "Disable" }).click();
  await expect(admin.page.getByText("Disabled. They are logged out immediately.")).toBeVisible(); // wait for the save before checking
  const res = await bidder.ctx.request.get("/api/me");
  expect(res.status()).toBe(401);
  await bidder.ctx.close(); await admin.ctx.close();
});

test("tabs on My bids work with arrow keys and the URL hash", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024");
  await page.goto("/my-bids");
  await page.getByRole("tab", { name: /Active/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Closed" })).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/#closed$/);
  await ctx.close();
});

test("admin: add a bidder, record each check, then approve", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin");
  await page.goto("/admin/bidders");
  await page.getByRole("button", { name: "Add bidder" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toContainText("Add bidder");
  await dlg.getByRole("button", { name: "Add bidder" }).click();
  await expect(dlg.getByText("Enter the full name.")).toBeVisible();
  await dlg.getByLabel("Full name").fill("Lakshmi Narayan");
  await dlg.getByLabel("Mobile number").fill("9876543210");
  await dlg.getByLabel("Full address").fill("14, Anna Salai, Chennai 600002");
  await dlg.getByLabel("Email").fill("lakshmi@example.in");
  await dlg.getByLabel("City").fill("Madurai");
  await dlg.getByRole("button", { name: "Add bidder" }).click();
  await expect(page).toHaveURL(/#verification$/);
  const card = page.locator("section", { hasText: "Lakshmi Narayan" });
  await expect(card).toBeVisible();
  const approve = card.getByRole("button", { name: "Approve and issue login" });
  await expect(approve).toBeDisabled();
  for (const check of ["Documents", "EMD"]) {
    await card.getByLabel(check).selectOption("ok");
  }
  await expect(approve).toBeEnabled();
  await approve.click();
  await expect(page.getByRole("dialog")).toContainText("shown only once");
  await ctx.close();
});

test("admin: old routes redirect and the admin lands on All auctions", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin");
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Properties up for auction" })).toBeVisible();
  await page.goto("/admin/people");
  await expect(page).toHaveURL(/\/admin\/bidders$/);
  await page.goto("/admin/verification");
  await expect(page).toHaveURL(/\/admin\/bidders#verification$/);
  await expect(page.getByRole("link", { name: "Overview" })).toHaveCount(0);
  await ctx.close();
});

test("private listings: the seeded private lot is visible only to its invited bidders", async ({ browser }) => {
  const invited = await open(browser, "bidder1024");
  await invited.page.goto("/");
  await invited.page.getByRole("searchbox", { name: "Search" }).fill("Penthouse");
  await expect(invited.page.getByText("Penthouse with terrace, Adyar")).toBeVisible();
  await expect(invited.page.getByRole("article").getByText("By invitation")).toBeVisible();
  const other = await open(browser, "bidder1031");
  await other.page.goto("/");
  await expect(other.page.getByRole("heading", { name: "Properties up for auction" })).toBeVisible();
  await other.page.getByRole("searchbox", { name: "Search" }).fill("Penthouse");
  await expect(other.page.getByText("Penthouse with terrace, Adyar")).toHaveCount(0);
  const res = await other.ctx.request.get("/api/lots/107");
  expect(res.status()).toBe(404);
  const bid = await other.ctx.request.post("/api/lots/107/bid", { data: { amount: 55_000_000 } });
  expect(bid.status()).toBe(404);
  await other.page.goto("/auctions/107");
  await expect(other.page.getByText("Auction not found")).toBeVisible();
  await invited.ctx.close(); await other.ctx.close();
});

test("private listings: the admin creates one for chosen bidders only", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin");
  await page.goto("/admin/listings/new");
  await page.getByLabel("Title").fill("Private villa, ECR");
  await page.getByLabel("District", { exact: true }).fill("Chennai");
  await page.getByLabel("State", { exact: true }).fill("Tamil Nadu");
  await page.getByLabel("Address").fill("22 Beach Road, Injambakkam");
  await page.getByLabel("Starting price (₹)").fill("30000000");
  await page.getByLabel("Bidding opens").fill("2030-01-01T10:00");
  await page.getByLabel("Bidding closes").fill("2030-01-02T10:00");
  await page.getByText("Private", { exact: true }).click();
  await page.getByRole("button", { name: "Publish listing" }).click();
  await expect(page.getByText("Choose at least one bidder for a private listing.")).toBeVisible();
  await page.getByRole("checkbox", { name: /Arjun Mehta/ }).check();
  await page.getByRole("button", { name: "Publish listing" }).click();
  await expect(page).toHaveURL("/admin/listings");
  await page.getByRole("searchbox", { name: "Search listings" }).fill("Private villa");
  await expect(page.getByRole("row", { name: /Private villa, ECR/ })).toContainText("Private, 1 bidder");
  const invited = await open(browser, "bidder1031"); // Arjun Mehta
  await invited.page.goto("/");
  await invited.page.getByRole("button", { name: /Upcoming/ }).click();
  await invited.page.getByRole("searchbox", { name: "Search" }).fill("Private villa");
  await expect(invited.page.getByText("Private villa, ECR")).toBeVisible();
  const notInvited = await open(browser, "bidder1024");
  await notInvited.page.goto("/");
  await notInvited.page.getByRole("button", { name: /Upcoming/ }).click();
  await notInvited.page.getByRole("searchbox", { name: "Search" }).fill("Private villa");
  await expect(notInvited.page.getByText("Private villa, ECR")).toHaveCount(0);
  await ctx.close(); await invited.ctx.close(); await notInvited.ctx.close();
});

test("earnest money: a bidder can pay before an auction opens, and the server refuses payment once it has closed", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024");
  await page.goto("/auctions/105"); // upcoming
  await expect(page.getByText("paying early lets you bid the moment it opens")).toBeVisible();
  await page.getByRole("button", { name: "Pay earnest money now" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("UTR number").fill("HDFCR52025100877777");
  await page.keyboard.press("Enter");
  await expect(page.getByText("You will be able to bid when bidding opens")).toBeVisible();
  const closed = await ctx.request.post("/api/lots/106/emd", { data: { utr: "HDFCR52025100866666" } });
  expect(closed.status()).toBe(400);
  await ctx.close();
});

test("profile: shows your details and changes your password with clear errors", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1031");
  await page.goto("/");
  await page.getByRole("link", { name: "Your profile" }).click();
  await expect(page).toHaveURL("/profile");
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
  await expect(page.getByText("arjun.mehta@example.in")).toBeVisible();

  await page.getByLabel("Current password", { exact: true }).fill("wrong-password1");
  await page.getByLabel("New password", { exact: true }).fill("short");
  await page.getByLabel("Confirm new password").fill("different1");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  await expect(page.getByText("The two passwords do not match.")).toBeVisible();

  await page.getByLabel("New password", { exact: true }).fill("newpass123");
  await page.getByLabel("Confirm new password").fill("newpass123");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password is not right.")).toBeVisible();

  await page.getByLabel("Current password", { exact: true }).fill("demo1234");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed")).toBeVisible();

  const old = await ctx.request.post("/api/login", { data: { username: "bidder1031", password: "demo1234" } });
  expect(old.status()).toBe(401);
  const fresh = await ctx.request.post("/api/login", { data: { username: "bidder1031", password: "newpass123" } });
  expect(fresh.status()).toBe(200);
  await ctx.close();
});

test("profile: the theme choice applies at once and survives a reload", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin", "light");
  await page.goto("/profile");
  await page.getByRole("radio", { name: /Dark/ }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.getByRole("radio", { name: /Dark/ })).toBeChecked();
  await page.getByRole("radio", { name: /Match my device/ }).check();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
  await ctx.close();
});

test("paging: auctions list pages at six cards and keeps the count right", async ({ browser }) => {
  const admin = await open(browser, "admin");
  const now = Date.now();
  for (let i = 1; i <= 3; i++) {
    const r = await admin.ctx.request.post("/api/admin/lots", { data: { title: `Paging test flat ${i}`, type: "Apartment", city: "Chennai", locality: "Adyar", address: "1 Test Street, Chennai", description: "", base: 1_000_000, step: 50_000, extendMin: 5, inspection: "", start: now - 3_600_000, end: now + 5 * 3_600_000, visibility: "public", invited: [] } });
    expect(r.ok()).toBeTruthy();
  }
  await admin.page.goto("/");
  await expect(admin.page.getByText(/Showing 1 to 6 of \d+ properties/)).toBeVisible();
  await admin.page.getByRole("button", { name: "Next" }).click();
  await expect(admin.page.getByText(/Showing 7 to \d+ of \d+ properties/)).toBeVisible();
  await admin.page.getByRole("searchbox", { name: "Search" }).fill("Paging test flat 2");
  await expect(admin.page.getByRole("navigation", { name: "Pagination" })).toHaveCount(0); // one match, no pager
  await expect(admin.page.getByText("Paging test flat 2")).toBeVisible();
  await admin.ctx.close();
});

test("paging and search: bidders, listings and payments", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin");
  await page.goto("/admin/bidders");
  await expect(page.getByText(/Showing 1 to 8 of \d+ bidders/)).toBeVisible();
  await page.getByRole("searchbox", { name: "Search bidders" }).fill("Fatima");
  await expect(page.getByRole("row", { name: /Fatima Sheikh/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Pagination" })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Search bidders" }).fill("nobody-matches-this");
  await expect(page.getByText("No bidders match.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search bidders" }).fill("");
  await page.getByLabel("Login status").selectOption("disabled");
  await expect(page.getByText("No bidders match.")).toBeVisible();

  await page.goto("/admin/listings");
  await page.getByLabel("Access").selectOption("private");
  await expect(page.getByRole("row", { name: /Penthouse with terrace/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Sterling Heights/ })).toHaveCount(0);

  await page.goto("/admin/bidders");
  await page.getByRole("row", { name: /Venkat Rao/ }).getByRole("button", { name: "Details" }).click();
  await page.getByRole("tab", { name: /Payments/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Mark received" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("row", { name: /Ananya Reddy/ }).getByRole("button", { name: "Details" }).click();
  await page.getByRole("tab", { name: /Payments/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Mark received" })).toHaveCount(0);
  await ctx.close();
});

test("paging: the bid history on a busy lot is paged", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1024");
  await page.goto("/auctions/101");
  await page.getByRole("button", { name: "Bid history" }).click();
  await expect(page.getByText(/Showing 1 to 6 of \d+ bids/)).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/Showing 7 to \d+ of \d+ bids/)).toBeVisible();
  await ctx.close();
});

test("search: the private-listing bidder picker filters by name", async ({ browser }) => {
  const { ctx, page } = await open(browser, "admin");
  await page.goto("/admin/listings/new");
  await page.getByText("Private", { exact: true }).click();
  await page.getByRole("searchbox", { name: "Search bidders" }).fill("Deepa");
  await expect(page.getByRole("checkbox", { name: /Deepa Iyer/ })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Arjun Mehta/ })).toHaveCount(0);
  await ctx.close();
});

test("profile: upload a photo, see it in the header, reload, then remove it; bad files are refused", async ({ browser }) => {
  const { ctx, page } = await open(browser, "bidder1031");
  await page.goto("/profile");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 120; c.height = 60;
    const x = c.getContext("2d")!; x.fillStyle = "#1e6b4e"; x.fillRect(0, 0, 120, 60);
    return c.toDataURL("image/png").split(",")[1];
  });
  const input = page.locator("input[type=file]");
  await input.setInputFiles({ name: "me.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByText("Photo updated.")).toBeVisible();
  await expect(page.locator("header img")).toHaveCount(1);
  await page.reload();
  await expect(page.locator("header img")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();

  await input.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert").filter({ hasText: "Choose a JPG, PNG or WebP image." })).toBeVisible();
  const bad = await ctx.request.post("/api/me/avatar", { data: { image: "data:text/html;base64,PGI+" } });
  expect(bad.status()).toBe(400);

  await page.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.locator("header img")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Upload photo" })).toBeVisible();
  await ctx.close();
});
