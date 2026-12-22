import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/env";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — Billetterie en ligne`,
    short_name: SITE_NAME,
    description: "Achetez vos tickets d'événements en ligne.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#C30B44",
    lang: "fr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
