# Mobile redesign of the bidder and admin portal, step-by-step listing form, Excel bulk upload

Date: 29 Oct 2026. Status: all phases built (29 Oct).

## Why

The public pages now follow CarWale's mobile layout (icon top bar, bottom tab bar, two-up swipe cards, full-screen
"All filters", bottom sheets, CarWale sizing). Once someone logs in, the portal drops back to the older desktop-first
layout: a hamburger menu, wide tables, long one-page forms. Bidders bid from their phones and the team works on the go,
so the signed-in portal should feel like the same product as the public site.

## Decisions already made (by the owner)

- Admin gets **everything** on the phone, not a reduced set.
- The **List a property** form becomes **step by step** (4 steps, progress bar, each step saves a draft).
- An **Excel bulk upload** creates **drafts to review**, never live listings.
- Photos for bulk upload come as **photo links in the sheet**; the server downloads them.
- Desktop (1024 px and wider) keeps its current layout unless a change is needed for the new features.
- Our colours and fonts; CarWale's layout and sizing.

## Goals / non-goals

Goals: one consistent phone experience for bidders and admins; every task doable one-handed; listing a property is
quick and hard to get wrong; a batch of properties can be loaded from one spreadsheet.

Non-goals: new auction rules, payments, notifications, or a native app. No change to who can see or do what.

Anti-goals: bulk upload publishing anything by itself; admin screens that need sideways scrolling; losing a half-filled
listing because the phone locked.

## Shared phone frame (both roles)

Same parts as the public pages, reused rather than rebuilt:

- **Top bar, 48 px:** back arrow or logo, page title, at most two icons (search, profile).
- **Bottom tab bar, 60 px**, per role (below).
- **Cards instead of tables.** Every table becomes a list of cards; tapping a card opens its detail page or a full-screen sheet.
- **Bottom sheets** for actions and short choices, the **full-screen two-pane filter page** for filtering, **sticky
  bottom action bars** for the main action on a page.
- **Sizes from CarWale:** section titles 19 px, card titles 15 px, pills 32 px tall, search bar 40 px, inputs and buttons
  at least 44 px, input text 16 px (stops phones zooming).
- Shared pieces move out of `components/mobile.tsx` into `components/mobile/` (cards, sheets, filters, tab bar, top bar)
  so the public site, bidder portal and admin portal all use the same ones.

## Bidder portal

Tab bar: **Auctions · My bids · Watchlist · Profile**.

1. **Auctions (home)**
   - Search and **All filters** at the top. Active filters show as removable chips.
   - Tabs: **Live now · Opening soon · Invited**. Invited holds private auctions this bidder can see.
   - Full-width cards show the photo, title, highest bid, time left and the bidder's own state: Leading, Outbid, or EMD needed.
2. **Auction detail**
   - Laid out like the public lot page: photo gallery with thumbnails, price and countdown, and tabs for Key details, Overview, Amenities and Terms.
   - A **sticky bid bar** sits at the bottom. It shows the minimum next bid and a **Place bid** button, which opens a bottom sheet with quick amounts (+1 step, +2, +5) and a typed amount. Confirmation states the amount in words.
   - If EMD isn't confirmed yet, the bar shows **Pay EMD** and its status instead.
   - The bid timeline sits under the price.
3. **My bids**
   - Tabs: **Bidding · Won · EMD**.
   - **Won** cards show the payment timeline (25% within 48 hours, balance within 15 days) and what to do next.
   - **EMD** cards show each payment's status: awaiting check, received, refund due, refunded.
4. **Watchlist:** watched auctions in the same cards (this is today's "watched" list, given its own tab).
5. **Profile:** a list of rows (Your details, Verification, Change password, Appearance, Log out), each opening a sheet or sub-page.

## Admin portal

Tab bar: **Auctions · Listings · Bidders · Enquiries** (Enquiries shows a count of new ones). The profile and a "More"
menu (audit log, demo listings) sit in the top bar.

1. **Auctions (live monitor)**
   - Live and upcoming auctions as cards: highest bid, number of bidders, time left, private badge. The ones closing soonest come first.
   - Tapping a card opens the detail page, with the bid history and the bidders, plus admin actions in a sheet.
2. **Listings**
   - Search, a status chip row (Drafts, Live, Upcoming, Ended), and an **Access** filter for public or private.
   - Cards show status and any **Needs photos** or **Incomplete** flags.
   - Each card has a "⋯" sheet: Edit, Preview, Hide, Delete.
   - A floating **+ List a property** button opens a choice: **One property** (the step-by-step form) or **Bulk upload (Excel)**.
3. **Bidders**
   - Tabs: **Verified · Verification · EMD**.
   - Verification cards open a full-screen checklist of the existing checks, with Approve and Reject at the bottom.
   - EMD has segments for Awaiting bank check, Received, Refunds due and Refunded. Confirming a payment is a sheet with the amount and a confirm button.
   - **Add bidder** is a button on the Verification tab.
4. **Enquiries**
   - Cards show name, company (for a builder), property type, city and when the enquiry came in.
   - **Call** and **WhatsApp** buttons open the phone's dialler or WhatsApp.
   - The status (New, Contacted, Listed, Closed) is changed from a sheet.

## List a property: step-by-step form

One flow for create and edit, on phone and desktop. A progress bar runs along the top; on desktop the steps also show
down the left. A sticky bottom bar holds **Back** and **Save & next**. Every "Save & next" saves a draft (drafts already
exist on the server), so stopping halfway loses nothing.

1. **Property**
   - Type tiles with everyday names: Plot or land, Flat or apartment, Independent house, Villa.
   - Title (suggested from type and locality), city, locality, address, map link and area.
   - The type's own details: land type or amenities, bedrooms where they apply, facing, shastra, property age, possession status, legal documents. Only the details that fit the type are shown.
   - Description.
2. **Photos**
   - Add up to 10 photos and 1 video, drag to reorder; the first photo is the cover.
   - Upload progress shows on each tile, and a failed upload can be retried.
3. **Auction terms**
   - Starting price, with an "in words" hint.
   - Bid step, and EMD, which follows 10% of the starting price until edited (as today).
   - Start and end times, the last-minute extension, and the inspection time.
   - A plain-English summary updates as you type, e.g. "Bids start at ₹98 L and go up by ₹50,000…".
4. **Who can bid and review**
   - Public or private. Private uses the invite picker, which asks for EMD already received (as today).
   - Then a review card for each step with **Edit** links, and **Publish** or **Save as draft**.

Validation stays the same as today (same schema and server rules); errors appear on the step they belong to, and
Publish jumps to the first step with a problem. Once a listing has bids, price fields stay locked (as today).

## Excel bulk upload

Page: **Listings → + → Bulk upload (Excel)**, at `/admin/listings/import`.

1. **Download the template:** an `.xlsx` with one row per property.
   - Dropdowns for property type, shastra, age, possession and legal, and a second sheet explaining every column.
   - Columns: Title, Property type, City, State, Locality, Address, Map link, Area (sq ft), Bedrooms, Land type or amenities (comma separated), Facing, Shastra, Property age, Possession status, Legal documents, Description, Starting price, Bid step, EMD, Start, End, Inspection, Photo links.
   - Photo links are separated by commas or new lines, up to 10.
   - `.csv` is also accepted.
2. **Upload the file:** it is read in the browser, and a preview lists every row as Ready or with its problems in plain words, e.g. "Row 7: City is empty", "Row 9: 'Flat' is not a property type, use Flat or apartment".
   - The admin can untick rows, or fix the sheet and upload again.
   - The limit is **200 rows** per file.
3. **Import:** the ticked rows go to one admin-only endpoint, which checks each row with the same rules as the form and creates **drafts only**, even when price and times are filled in.
4. **Photo links:** downloaded by the server and saved to the same photo storage the form uses.
   - Google Drive share links are turned into direct downloads.
   - A failed photo doesn't stop its row: the draft is created and flagged **Needs photos**.
5. **Result:** "18 drafts created · 2 need photos · 1 row skipped", with a link to **Review drafts**. That opens Listings filtered to these drafts, and each one opens in the step-by-step form for checking and publishing.
6. Every import is written to the audit log: who, when, file name and row count.

Safety for the photo downloads (the server fetches addresses supplied in a sheet):
- https only, and addresses that point inside the server's own network are refused, checked after the name is looked up.
- Only jpeg, png or webp files, up to 8 MB each, with a 10-second timeout.
- At most 10 photos a row, and at most 4 downloads running at once.
- Redirects are followed only after the same checks.

New dependencies:
- One small library to read Excel in the browser (`read-excel-file`, MIT).
- The template is a fixed file in `public/`, built once by a script, so writing Excel needs no library at runtime.

## Build order

Each phase ships on its own, checked with phone screenshots (360 px, light and dark), lint and build; the owner runs the tests.

1. **Shared phone frame:** move the shared pieces into `components/mobile/`, add the per-role tab bars and the 48 px top bar for signed-in pages.
2. **Bidder:** Auctions, Auction detail with the bid bar and bid sheet, My bids, Watchlist, Profile.
3. **Admin:** Auctions monitor, Listings, Bidders/Verification/EMD, Enquiries.
4. **Listing form:** the 4-step flow, on phone and desktop.
5. **Bulk upload:** template, preview, import endpoint, photo fetcher, result screen and "Needs photos" flag.

## Left to the builder

- Exact card layouts and icons within the sizes above.
- The wording of the column notes in the template.
- Whether the bid sheet's quick amounts are +1/+2/+5 steps or fixed rupee amounts (default: steps).

## Built (29 Oct)

- Shared frame: 48 px top bar, role tab bars (admin: Auctions, Listings, Bidders, Enquiries with a new-enquiry count),
  hidden on auction pages and the listing form. Tables become cards on phones, dropdown filters become pills with a sheet,
  centred popups rise from the bottom, page furniture at CarWale sizes. All in the shared components, so every page gets it.
- Admin pages: needs-attention tiles and filters as swipe rows, Listings with a floating "List a property" (one or bulk),
  "Needs photos" badge, Enquiries with Call and WhatsApp and status pills.
- Listing form: 4 steps with autosave; drafts now keep any price, EMD and times given (server change in parseLotInput).
- Bulk upload: /admin/listings/import, template at /listing-template.xlsx, photo links fetched with the safety rules above.
- Enquiries gained a company column (schema version 19).
- Bidder portal (phones): tab bar Auctions, My bids, Watchlist, Profile. Auctions home (`components/bidder-mobile.tsx`) has
  payments due, a "Your live bids" swipe row, search, All filters (the public filter page), and Live now / Opening soon /
  Invited tabs; cards carry Leading, Outbid, EMD paid or EMD being checked. The auction page opens on the swipe gallery
  (`components/gallery.tsx`, shared with the public lot page), sections are tabs, and a bid bar is always on screen: Place bid
  opens a sheet with the stepper and quick amounts, and the confirmation shows the amount in words. My bids tabs: Bidding,
  Closed, Won, EMD (Verification moved to Profile). New /watchlist page. Profile is rows that open sheets.
  My call: no typed-amount box in the bid sheet (the stepper and quick amounts cover it).
