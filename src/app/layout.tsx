import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/env";
import { absoluteUrl, OG_DEFAULTS, OG_SIZE } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  // image choisie dans l'admin, sinon image générée automatiquement (app/opengraph-image.tsx)
  const ogImage = s.site_og_image ? [{ url: absoluteUrl(s.site_og_image) }] : [{ url: "/opengraph-image", ...OG_SIZE, alt: `${SITE_NAME} — Billetterie en ligne au Cameroun` }];
  const title = `${SITE_NAME} — Billetterie en ligne au Cameroun`;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${SITE_NAME}` },
    description: s.site_description,
    keywords: s.site_keywords.split(",").map((k) => k.trim()).filter(Boolean),
    applicationName: SITE_NAME,
    openGraph: { ...OG_DEFAULTS, type: "website", title, description: s.site_description, images: ogImage },
    twitter: { card: "summary_large_image", title, description: s.site_description, images: ogImage.map((i) => i.url) },
    robots: { index: true, follow: true },
    verification: s.google_verification ? { google: s.google_verification } : undefined,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#C30B44",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("tk-theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Inter:wght@400;500;600;700;800&family=Raleway:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
