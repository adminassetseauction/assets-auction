import type { Metadata } from "next";
import { Clause, LegalShell, List } from "@/components/legal";

export const metadata: Metadata = { title: "Terms of Use and Auction Terms · Assets eAuction" };

/** Placeholders in [brackets] are for the company and its lawyer to fill in or change before launch. */
export default function Terms() {
  return (
    <LegalShell title="Terms of Use and Auction Terms" intro="How you may use Assets eAuction, and the rules every auction on it follows. Part A covers the site; Part B covers bidding, payment and sale.">
      <h2 className="border-b border-line pb-2 text-2xl" id="terms-of-use">Part A · Terms of Use</h2>

      <Clause title="1. Who we are">
        <p>Assets eAuction (“we”, “us”) is operated by [registered company name], [CIN], of [registered address]. We run an online platform where owners and developers offer property for sale by auction, and verified bidders bid for it.</p>
      </Clause>
      <Clause title="2. Our role">
        <p>We are a platform and an auction organiser. Unless a listing says otherwise, we do not own the properties listed and are not a party to the sale between the seller and the buyer. We check the documents sellers give us, but we do not guarantee title, area, approvals or condition. Do your own checks, including a title search and a site visit, before you bid.</p>
      </Clause>
      <Clause title="3. Using the site">
        <List items={[
          "Anyone can read public listings. To bid, you must be verified and given a login.",
          "You must be 18 or older and able to enter a binding contract.",
          "Give true details. Keep your password private. You are responsible for everything done through your login. Tell us at once if you think someone else has used it.",
          "Do not place false or joke bids, bid against yourself through another account, scrape the site, probe its security or interfere with an auction.",
          "We may suspend or close an account that breaks these terms or that we believe is being used for fraud.",
        ]} />
      </Clause>
      <Clause title="4. Listings and content">
        <p>Descriptions, photographs, areas, prices and amenities come from sellers and from our own visits. We try to keep them accurate, but they may contain errors and may change. Photographs and plans are illustrations. A listing is an invitation to bid, not an offer that must be accepted.</p>
        <p>Sellers confirm that they own the property or are authorised to sell it, that the details they give are true, and that nothing prevents the sale. A seller who gives false details is responsible for the loss it causes.</p>
      </Clause>
      <Clause title="5. Liability">
        <p>To the extent the law allows, we are not liable for loss that arises from a listing’s content, a seller’s act, a defect in title, a delay in registration, the site being unavailable, or a failure of your network or device. Our liability for any claim about the site is limited to [amount or the fees paid to us for the auction in question]. Nothing here limits liability that the law does not allow us to limit.</p>
      </Clause>
      <Clause title="6. Law and disputes">
        <p>These terms are governed by the laws of India. Disputes are first raised through the grievance process in the <a href="/privacy#grievance">Privacy Notice</a>. If they are not settled, they go to [arbitration in city / the courts at city].</p>
      </Clause>
      <Clause title="7. Changes">
        <p>We may update these terms. The version on this page when you place a bid applies to that auction.</p>
      </Clause>

      <h2 className="mt-4 border-b border-line pb-2 text-2xl" id="auction-terms">Part B · Auction Terms</h2>

      <Clause title="1. Becoming a bidder">
        <p>We check your identity, address and bank account and run a background check before we give you a login. This takes 2 to 4 working days. You agree to these checks when you apply. We may refuse or cancel verification without giving a reason.</p>
      </Clause>
      <Clause title="2. Earnest money">
        <List items={[
          "To bid on a lot you must pay its earnest money (EMD), shown on the lot, by NEFT or RTGS to our earnest money account [account name, bank, account number and IFSC], and enter the UTR number.",
          "We confirm each payment by hand. This can take up to 2 hours. You cannot bid until it is confirmed, so pay before the auction opens.",
          "The EMD is for one lot only. Do not pay it to any person or account other than the one shown on your logged-in screen.",
          "If you do not win, we refund your EMD to the bank account you gave when you were verified, within [number] working days of the auction closing.",
          "If you win, your EMD counts toward the price.",
        ]} />
      </Clause>
      <Clause title="3. How bidding works">
        <List items={[
          "Each lot has a start price, a minimum step between bids, an opening time and a closing time. A bid must be at least the current highest bid plus the step.",
          "A bid is a binding offer and cannot be withdrawn.",
          "A bid in the last minutes may extend the closing time by the extension shown on the lot, so that others can respond.",
          "The highest valid bid at closing wins, if it meets the seller’s reserve price. If the reserve is not met, there is no sale and the EMD is refunded.",
          "Times are Indian Standard Time and follow our server’s clock.",
          "We may pause, extend, cancel or withdraw an auction, or reject a bid, if we find an error, fraud, a dispute over title or a technical fault. In that case EMD is refunded and we are not liable for any other loss.",
        ]} />
      </Clause>
      <Clause title="4. If you win">
        <List items={[
          "Within 48 hours of the auction closing, pay 25% of the winning price, less the EMD you have already paid.",
          "Within 15 days after that, pay the balance.",
          "We then arrange the sale deed and its registration with you and the seller. Keep your ID and bank details ready.",
          "Stamp duty, registration fees, TDS under section 194-IA of the Income-tax Act, GST where it applies, and other charges on the sale are paid by [the buyer / as the sale agreement states] in addition to the price.",
        ]} />
      </Clause>
      <Clause title="5. If you do not pay">
        <p>If the winner does not pay the deposit or the balance in time, we may cancel the sale and keep the EMD as [liquidated damages, a reasonable estimate of our and the seller’s loss]. We may also offer the property to the next bidder or auction it again, and bar the bidder from future auctions. [Your lawyer should confirm the amount and wording of this clause.]</p>
      </Clause>
      <Clause title="6. As is where is">
        <p>Properties are sold as is where is, as is what is, and without recourse, unless the lot says otherwise. Inspect the property in its inspection window and check the title, approvals, dues and possession before you bid. We give no warranty about them. Any dues on the property (such as tax, maintenance or utility charges) are [the buyer’s / the seller’s] unless the lot says otherwise.</p>
      </Clause>
      <Clause title="7. Private auctions">
        <p>Some lots are private and show only to invited bidders after login. They follow the same terms. Do not share their details with others.</p>
      </Clause>
      <Clause title="8. Sellers">
        <p>A seller who lists with us agrees a separate listing agreement that sets the reserve price, our fee and the seller’s warranties on title. The seller may not withdraw a lot after bidding opens except as that agreement allows.</p>
      </Clause>
    </LegalShell>
  );
}
