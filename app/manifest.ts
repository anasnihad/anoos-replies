import type { MetadataRoute } from "next";

// Makes Anoos Replies installable: on iPhone via Safari → Share → "Add to Home
// Screen", on a laptop through the browser's install button (Chrome, Brave,
// Edge). It then opens standalone, with its own icon and no browser chrome.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "انوس للردود",
    short_name: "انوس",
    description: "ردود تلقائية على تعليقات ورسائل إنستغرام — Anoos Replies",
    lang: "ar",
    dir: "rtl",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fffcf6",
    theme_color: "#00666b",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
