import type { Metadata, Viewport } from "next";
import { Figtree, Newsreader } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "https://assetseauction.online"), // the same site address the emails use
  title: { default: "Assets eAuction", template: "%s · Assets eAuction" },
  description: "Verified property e-auctions.",
  applicationName: "Assets eAuction",
  appleWebApp: { capable: true, title: "eAuction", statusBarStyle: "default" }, // iPhone: Share > Add to Home Screen opens full screen
};

// the phone's status bar and the installed app's title bar take the page colour
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#FFFFFF" }, { media: "(prefers-color-scheme: dark)", color: "#1C212C" }],
};

// Applies the saved theme before first paint so there is no flash. No saved choice = follow the system.
const themeInit = `try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${newsreader.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInit }} /></head>
      <body className="min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
