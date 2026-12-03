# UAT scenarios — 360watts e-auction

Run against a **preview or local** deployment with demo data, not https://assetseauction.online:
"Reset demo data" wipes the whole database, including real listings.

Demo logins (after a reset): admin `admin` / `demo1234`; bidders e.g. `priya` / `demo1234`. Use two browsers
(or one normal + one private window) to play two bidders at once. Mark each row Pass / Fail / Note.

## 1. Sign-in and sessions

| # | Scenario | Steps | Expected |
|---|---|---|---|
| 1.1 | Logged-out access | Open `/`, `/admin`, `/my-bids` while signed out | Redirect to `/login?next=…`; after login you land on the page you asked for |
| 1.2 | Wrong password lockout | 5 wrong passwords for one username | 6th try: "Too many wrong tries. Wait 15 minutes" — even with the right password |
| 1.3 | Lockout is per username | After 1.2, sign in as another user | Works |
| 1.4 | Bidder opens admin | As a bidder, open `/admin/listings` | "Forbidden" page; no admin data loads |
| 1.5 | Forged role cookie | As a bidder, set cookie `role=admin` in devtools, open `/admin` | Page shell may show, but every list is empty / errors (API answers 403) |
| 1.6 | Admin opens My bids | As admin, open `/my-bids` | Forbidden page |
| 1.7 | Logout | Log out, press Back | Protected pages redirect to login |
| 1.8 | Change password | Profile → change password with wrong current, same as current, then valid | First two refused with a message; valid one works; other devices are signed out, this one stays |
| 1.9 | Disabled mid-session | Admin disables a bidder who is on a live lot page | Bidder's live updates stop; next action asks them to log in; login refused |
| 1.10 | Password reset by admin | Admin → People → reset password | New password shown once; old one stops working; bidder's sessions end |

## 2. Becoming a bidder

| # | Scenario | Steps | Expected |
|---|---|---|---|
| 2.1 | Public form validation | `/get-verified` with empty name, phone `123`, email `x` | Field errors under each field |
| 2.2 | Valid application | Submit a valid one | Success; appears in Admin → Verification |
| 2.3 | Duplicate open application | Submit again with same email **or** same phone (try `+91 98765 43210` vs `9876543210`) | "We already have an application…" |
| 2.4 | Already a bidder | Apply with an existing bidder's email or phone | "A bidder account with this email or phone number already exists." |
| 2.5 | Spam limit | 6 applications from one network within an hour (different emails) | 6th refused "Too many applications…" |
| 2.6 | Admin adds bidders | Admin → Bidders → Add bidder, 6+ times in a row | All accepted (no hourly limit for the company) |
| 2.7 | Approve with checks pending | Try to approve before all checks are OK | Refused "Finish all checks before approving." |
| 2.8 | Approve | Mark all checks OK, approve | Username + password shown once; email sent (or the screen says it was not); new bidder can log in |
| 2.9 | Reject | Reject an application | Disappears from the queue; no account created |

## 3. Listings (admin)

| # | Scenario | Steps | Expected |
|---|---|---|---|
| 3.1 | Draft with details only | New listing, fill title/type/district/address only, save | Saved as draft; bidders cannot see it in list or by URL `/auctions/<id>` |
| 3.2 | Publish draft with past dates | Edit the draft, set start/close in the past, publish | Refused: "Closing time must be in the future." |
| 3.3 | Publish draft | Set future start/close, price, step, publish | Visible to bidders as Upcoming |
| 3.4 | New listing, start in past | New listing with opening time in the past | Refused: "Opening time must be in the future." |
| 3.5 | Close before open | Close time earlier than open time | Field error on closing time |
| 3.6 | Media rules | Publish with no photo/video (where storage is set up); upload a .pdf; an 11th photo; a 2nd video; a photo > 8 MB | Each refused with its own message |
| 3.7 | Private listing, no invitees | Visibility private, nobody chosen | "Choose at least one bidder for a private listing." |
| 3.8 | Private → public | Private listing with invitees, switch to Public, save | Saves; all bidders see it |
| 3.9 | Invitee later disabled | Private listing invites bidder X; disable X; edit the listing (e.g. title) | Saves (X stays on the list, still cannot sign in) |
| 3.10 | Invite a disabled bidder | On a new listing, invite a disabled bidder | "Some of the chosen bidders were not found or are disabled." |
| 3.11 | Edit before any bid | Change price, step, times | All change; EMD becomes 10% of the new price |
| 3.12 | Edit after EMD paid, no bid | Change price / step / visibility / invitees | Refused (locked); title, description, media still editable |
| 3.13 | Edit after a bid, live | Move the closing time later; try to move the opening time | Closing time moves; opening time refused |
| 3.14 | Edit after close | Ended listing with bids: change closing time | Refused |
| 3.15 | Published → draft | Try to save a published listing as draft | Refused |
| 3.16 | Delete | Delete a listing with no bids/payments; then one with bids | First deleted; second refused "cannot be deleted" |
| 3.17 | Reschedule a no-sale lot | Lot closed with no bids (bidders paid EMD) → set new future times | Lot reopens; those EMDs show as held again, not "refund due" |

## 4. Earnest money (EMD)

| # | Scenario | Steps | Expected |
|---|---|---|---|
| 4.1 | Bid without EMD | Bidder opens a live lot without paying EMD | Bid button blocked / "Pay the earnest money…" |
| 4.2 | UTR validation | Submit UTR `abc`, amount `0`, amount `12.5` | Field errors |
| 4.3 | Submit EMD | Valid UTR + amount | Shows pending; appears in Admin → EMD |
| 4.4 | Resubmit while pending | Submit again with a different UTR | Replaces the pending one (one row, new UTR) |
| 4.5 | Amount below required | Pay less than the lot's EMD; admin views it | Admin sees paid vs required clearly **before** confirming (confirming is not blocked — check the screen makes the gap obvious) |
| 4.6 | Confirm | Admin confirms | Bidder can now bid; resubmitting says "already confirmed" |
| 4.7 | EMD on closed lot | Pay EMD on an ended lot | "This auction has closed." |
| 4.8 | EMD recorded by company | Private listing: enter EMD received for an invitee at creation | Invitee can bid at once; Admin → EMD shows "Recorded by company" |
| 4.9 | EMD on a draft / uninvited private lot | Call it by URL | "Auction not found." |

## 5. Bidding

| # | Scenario | Steps | Expected |
|---|---|---|---|
| 5.1 | Before opening | Bid on an upcoming lot | "Bidding has not opened yet." |
| 5.2 | First bid | Bid exactly the starting price | Accepted; you are leading |
| 5.3 | Below minimum | Bid less than current + step | "Outbid. The minimum bid is now ₹…" |
| 5.4 | Off-step | Bid not on a multiple of the step from the base | "Bids go up in multiples of ₹…" |
| 5.5 | Typo guard | Bid > 10× current price | "more than 10 times the current price" |
| 5.6 | Outbid yourself | Leader bids again | "You are already the highest bidder." |
| 5.7 | Simultaneous bids | Two bidders submit the same amount at the same instant | Exactly one accepted, the other told "Outbid" |
| 5.8 | Live updates | Bidder A bids; watch Bidder B's open page | B sees the new price within ~3 s without refreshing |
| 5.9 | Anti-sniping | Bid inside the last 5 minutes | Close moves out 5 min; total extension capped at 30 min past the original close |
| 5.10 | After close | Bid after the timer hits zero | "This auction has closed." |
| 5.11 | Privacy | As bidder B, view the bid history and the leader | Other bidders appear by username only; leader name shown only if it's you; no street address/locality/map |
| 5.12 | Private lot, uninvited | Uninvited bidder opens `/auctions/<id>` of a private lot | Not found |
| 5.13 | Admin bids | Admin tries to bid (API) | "Only bidders can bid." |
| 5.14 | Watchlist | Watch / unwatch a lot | Toggles; persists after reload |

## 6. After the close (settlement and refunds)

| # | Scenario | Steps | Expected |
|---|---|---|---|
| 6.1 | Sale | Lot closes with bids; open Admin → settlements | Winner, price, 25% deposit (minus EMD), balance, deposit due 48 h after close |
| 6.2 | No sale | Lot closes with no bids | Settlement "no sale"; paid EMDs marked refund due |
| 6.3 | Losers' EMD | After a sale | Losers' EMD = refund due; winner's = retained |
| 6.4 | Refund | Mark a refund with UTR `123` then a valid one | First refused (6–30 chars); second records ref + date; bidder sees it under My bids |
| 6.5 | Deposit → balance → complete | Advance each step; try to skip ahead | Steps in order only; skipping refused |
| 6.6 | Default | Mark winner defaulted | Winner's EMD becomes forfeited |
| 6.7 | Audit trail | Admin → audit | Every admin action above listed with who and when |

## 7. General

| # | Scenario | Expected |
|---|---|---|
| 7.1 | Phone width (360 px) on every page | No sideways scroll; buttons reachable |
| 7.2 | Dark mode | Text readable everywhere |
| 7.3 | Two admins edit one listing at once | Last save wins; check nothing breaks |
| 7.4 | Custom domain | `assetseauction.online` and `www.` both load over HTTPS |

## Known gaps (decide, not bugs in the steps above)

- **Shortening a live auction**: once bids exist the admin can still move the closing time *earlier* (to any future time). Many e-auction rules only allow extending.
- **Refunded EMD + reschedule**: if a no-sale lot's EMD was already refunded and the lot is then rescheduled, that bidder can still bid without paying again.
- **Lockout as a nuisance**: anyone who knows a username can lock that account for 15 minutes with 5 wrong passwords.
- **Underpaid EMD can be confirmed** (see 4.5): the server does not compare amount to required.
- **Reset demo data** on the live site deletes real listings, bidders and payments.
