import { SiteMenu } from "@/components/SiteMenu";
import { getCustomer } from "@/lib/customer-auth";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { toPublicBadges } from "@/lib/badges";
import { mapsLink } from "@/lib/maps";
import { formatEventDate } from "@/lib/format";
import { availability, isBuyable, releaseExpiredOrders, remaining } from "@/lib/orders";
import { ticketTags } from "@/lib/tags";
import { eventJsonLd, jsonLdString, truncate, OG_DEFAULTS, OG_SIZE, SEO_DESC_MAX } from "@/lib/seo";
import { EventView } from "./EventView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const e = await db.event.findUnique({ where: { slug: params.slug } });
  if (!e || !e.published) return { title: "Événement", robots: { index: false, follow: false } };

  const title = e.seoTitle || `${e.title} — tickets à ${e.city}`;
  const description = truncate(
    e.seoDescription || e.description || `${e.title} — ${formatEventDate(e.startsAt)} — ${e.venue}, ${e.city}. Achetez vos tickets en ligne.`,
    SEO_DESC_MAX,
  );
  const url = `/events/${e.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    // image de partage générée : affiche + titre + date + lieu + prix (voir opengraph-image.tsx)
    openGraph: { ...OG_DEFAULTS, type: "website", url, title, description, images: [{ url: `${url}/opengraph-image`, ...OG_SIZE, alt: e.title }] },
    twitter: { card: "summary_large_image", title, description, images: [`${url}/opengraph-image`] },
  };
}

export default async function EventPage({ params }: { params: { slug: string } }) {
  await releaseExpiredOrders();
  const event = await db.event.findUnique({
    where: { slug: params.slug },
    include: {
      badges: true,
      ticketTypes: { where: { active: true }, orderBy: [{ position: "asc" }, { price: "asc" }], include: { badges: true } },
    },
  });
  if (!event) notFound();
  const isAdmin = !!(await getSession());
  if (!event.published && !isAdmin) notFound();

  const now = new Date();
  const jsonLd = eventJsonLd({
    slug: event.slug,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt,
    venue: event.venue,
    city: event.city,
    mapUrl: event.mapUrl,
    artists: event.artists,
    organizerName: event.organizerName,
    posterUrl: event.posterUrl,
    tickets: event.ticketTypes.map((t) => ({
      name: t.name,
      price: t.price,
      available: isBuyable(availability(t, now)),
      salesStart: t.salesStart,
      salesEnd: t.salesEnd,
    })),
  });

  return (
    <>
      {event.published && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />}
      <EventView
        menu={<SiteMenu name={(await getCustomer())?.name ?? null} />}
      draft={!event.published}
      event={{
        id: event.id,
        slug: event.slug,
        title: event.title,
        dateLabel: formatEventDate(event.startsAt),
        venue: `${event.venue}, ${event.city}`,
        mapsUrl: mapsLink(event.venue, event.city, event.mapUrl),
        organizer: event.organizerName,
        poster: event.posterUrl,
        description: event.description,
        conditions: event.conditions,
        badges: toPublicBadges(event.badges),
        startsAtIso: event.startsAt.toISOString(),
      }}
      tickets={event.ticketTypes.map((t) => ({
        id: t.id,
        name: t.name,
        price: t.price,
        details: t.details,
        maxPerOrder: Math.min(t.maxPerOrder, Math.max(remaining(t), 0)),
        state: availability(t, now),
        badges: toPublicBadges(t.badges),
        tags: ticketTags(t, event.ticketTypes),
      }))}
      />
    </>
  );
}
