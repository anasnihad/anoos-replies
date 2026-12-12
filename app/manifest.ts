import type { MetadataRoute } from "next";

// Makes ANOOS SH R installable: on iPhone via Safari → Share → "Add to Home
// Screen", on a laptop through the browser's install button (Chrome, Brave,
// Edge). It then opens standalone, with its own icon and no browser chrome.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ANOOS SH R",
    short_name: "ANOOS SH R",
    description: "ردود تلقائية على تعليقات ورسائل إنستغرام — ANOOS SH R",
    lang: "ar",
    dir: "rtl",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#03060d",
    theme_color: "#03060d",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
