import { SITE_NAME, SITE_URL } from "./env";
import { mapsLink } from "./maps";

/** URL absolue à partir d'un chemin ou d'une URL déjà complète */
export const absoluteUrl = (path: string) => (/^https?:\/\//i.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`);

export const SEO_TITLE_MAX = 60;
export const SEO_DESC_MAX = 160;

/** Coupe proprement un texte à `max` caractères (sans couper un mot en deux). */
export function truncate(text: string, max: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
}

type SeoEvent = {
  title: string;
  description: string;
  posterUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  venue: string;
  city: string;
};

/** Contrôle SEO d'un événement : retourne les points à corriger. */
export function seoAudit(e: SeoEvent) {
  const title = e.seoTitle || e.title;
  const desc = e.seoDescription || e.description;
  const issues: string[] = [];
  if (title.length > SEO_TITLE_MAX) issues.push(`Titre trop long (${title.length}/${SEO_TITLE_MAX})`);
  if (!e.seoDescription && !e.description.trim()) issues.push("Aucune description");
  else if (desc.trim().length < 70) issues.push("Description trop courte (70 caractères minimum)");
  if (!e.posterUrl) issues.push("Pas d'affiche");
  return { issues, score: Math.max(0, 100 - issues.length * 25) };
}

/** Données structurées schema.org/Event pour Google */
export function eventJsonLd(e: {
  slug: string;
  title: string;
  description: string;
  startsAt: Date;
  venue: string;
  city: string;
  mapUrl?: string | null;
  artists?: string | null;
  organizerName: string;
  posterUrl: string | null;
  tickets: { name: string; price: number; available: boolean; salesStart: Date | null; salesEnd: Date | null }[];
}) {
  const url = absoluteUrl(`/events/${e.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    description: truncate(e.description || `${e.title} à ${e.venue}, ${e.city}`, 300),
    startDate: e.startsAt.toISOString(),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: e.venue,
      hasMap: mapsLink(e.venue, e.city, e.mapUrl),
      address: { "@type": "PostalAddress", addressLocality: e.city },
    },
    image: e.posterUrl ? [absoluteUrl(e.posterUrl)] : undefined,
    performer: e.artists ? e.artists.split(/[·,|]/).map((n) => n.trim()).filter(Boolean).map((name) => ({ "@type": "PerformingGroup", name })) : undefined,
    organizer: { "@type": "Organization", name: e.organizerName },
    url,
    offers: e.tickets.map((t) => ({
      "@type": "Offer",
      name: t.name,
      price: t.price,
      priceCurrency: "XAF",
      url,
      availability: t.available ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      validFrom: t.salesStart?.toISOString(),
      validThrough: t.salesEnd?.toISOString(),
    })),
  };
}

export const websiteJsonLd = (description: string) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  description,
  inLanguage: "fr",
});

/** Échappe `<` pour pouvoir injecter le JSON-LD dans une balise <script> sans risque. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/** Champs Open Graph communs : un `openGraph` défini dans une page remplace celui du layout, il faut donc les répéter. */
export const OG_DEFAULTS = { siteName: SITE_NAME, locale: "fr_FR" } as const;
export const OG_SIZE = { width: 1200, height: 630 } as const;
