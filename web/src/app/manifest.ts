import type { MetadataRoute } from "next";

// Makes the site installable as an app (Add to Home screen / Install): its own icon, opens full screen without the browser bar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Assets eAuction",
    short_name: "eAuction",
    description: "Verified property e-auctions. Browse, bid live and follow your auctions.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBF8F2",
    theme_color: "#FFFFFF",
    categories: ["business", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // long-press the app icon
    shortcuts: [
      { name: "Browse auctions", url: "/browse", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My bids", url: "/my-bids", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
