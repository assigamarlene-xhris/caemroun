import type { Metadata } from "next";
import Link from "next/link";
import { BadgeRow } from "@/components/BadgeChip";
import { SiteFooter } from "@/components/SiteFooter";
import { Calendar, Pin } from "@/components/icons";
import { SiteHeader } from "@/components/SiteHeader";
import { CATEGORIES, categoryOf, isCategory } from "@/lib/categories";
import { toPublicBadges } from "@/lib/badges";
import { db } from "@/lib/db";
import { SITE_NAME } from "@/lib/env";
import { fcfa, formatEventDate } from "@/lib/format";
import { remaining } from "@/lib/orders";
import { absoluteUrl, jsonLdString, OG_DEFAULTS, OG_SIZE, websiteJsonLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const title = `${SITE_NAME} — Billetterie en ligne au Cameroun`;
  const images = s.site_og_image ? [{ url: absoluteUrl(s.site_og_image) }] : [{ url: "/opengraph-image", ...OG_SIZE, alt: title }];
  return {
    alternates: { canonical: "/" },
    openGraph: { ...OG_DEFAULTS, type: "website", url: "/", title, description: s.site_description, images },
  };
}

/** « Yaoundé, Cameroun » → « Yaoundé » */
const cityOf = (city: string) => city.split(",")[0].trim();
const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TRUST = [
  { label: "Paiement sécurisé", icon: "M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z M8.5 12l2.5 2.5 4.5-5" },
  { label: "Accès rapide", icon: "M13 2L4 14h7l-1 8 9-12h-7z" },
  { label: "Support réactif", icon: "M4 14v-2a8 8 0 0 1 16 0v2 M4 14h3v5H4z M17 14h3v5h-3z" },
  { label: "Vivez vos passions", icon: "M12 20S3 14.5 3 8.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 9 2.5C21 14.5 12 20 12 20z" },
];

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

type Search = { ville?: string; q?: string; categorie?: string };

export default async function HomePage({ searchParams }: { searchParams: Search }) {
  const [events, settings] = await Promise.all([
    db.event.findMany({
      where: { published: true, startsAt: { gte: new Date(Date.now() - 12 * 3600_000) } },
      orderBy: { startsAt: "asc" },
      include: { ticketTypes: { where: { active: true } }, badges: true },
    }),
    getSettings(),
  ]);

  const cities = Array.from(new Set(events.map((e) => cityOf(e.city)))).sort((a, b) => a.localeCompare(b, "fr"));
  const city = cities.find((c) => norm(c) === norm(searchParams.ville ?? "")) ?? "";
  const category = isCategory(searchParams.categorie ?? "") ? searchParams.categorie! : "";
  const q = (searchParams.q ?? "").trim().slice(0, 80);

  const shown = events.filter(
    (e) =>
      (!city || cityOf(e.city) === city) &&
      (!category || e.category === category) &&
      (!q || norm(`${e.title} ${e.artists ?? ""} ${e.venue} ${e.city}`).includes(norm(q))),
  );

  /** Lien de filtre qui conserve les autres critères choisis. */
  const filterHref = (change: Search) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, ville: city, categorie: category, ...change })) if (v) params.set(k, v);
    const qs = params.toString();
    return `${qs ? `/?${qs}` : "/"}#evenements`;
  };

  const chip = (active: boolean) =>
    `flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold ${
      active ? "border-brand bg-brand text-white" : "border-gray-300 bg-white text-ink hover:border-brand"
    }`;

  return (
    <div className="min-h-screen bg-[#F6F7F8] font-admin text-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(websiteJsonLd(settings.site_description)) }} />
      <SiteHeader />

      <main>
        <section className="relative overflow-hidden bg-[#09080B] text-white">
          <div className="relative h-60 sm:h-72 lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-[62%]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero.jpg" alt="" className="tk-zoom h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09080B] via-transparent to-transparent lg:bg-gradient-to-r" />
            <p className="tk-write absolute right-4 top-4 -rotate-6 text-right font-['Caveat',cursive] text-[28px] leading-[0.95] lg:right-10 lg:top-12 lg:text-[44px]">
              Vivez l’émotion
              <br />
              en grand !
            </p>
          </div>
          <div className="relative mx-auto -mt-10 max-w-7xl px-4 pb-7 lg:mt-0 lg:px-8 lg:py-24">
            <h1 className="tk-up text-[31px] font-extrabold leading-[1.08] tracking-tight sm:text-[40px] lg:max-w-2xl lg:text-[58px]">
              Réservez vos billets pour les plus grands <span className="text-[#E5114F]">événements !</span>
            </h1>
            <p className="tk-up mt-3 text-[16px] text-white/75 [animation-delay:120ms] lg:text-[18px]">Concerts, spectacles, festivals et bien plus encore.</p>
            <a href="#evenements" className="tk-up [animation-delay:240ms] active:scale-95 mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-[#B30A3C] px-7 text-[15px] font-bold hover:bg-[#E5114F] sm:inline-flex sm:w-auto">
              Découvrir les événements
            </a>
          </div>
        </section>

        <div id="evenements" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-6">
          <form action="/#evenements" role="search" className="mx-auto flex max-w-3xl items-center gap-2 rounded-full border border-gray-300 bg-white p-1.5 pl-4">
            <Icon d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16z M21 21l-4.3-4.3" className="h-5 w-5 shrink-0 text-mute" />
            <input id="recherche" name="q" type="search" defaultValue={q} aria-label="Rechercher un événement" placeholder="Artiste, lieu, ville" style={{ background: "transparent", border: 0 }} className="min-w-0 flex-1 text-[16px] text-ink outline-none placeholder:text-mute" />
            {category && <input type="hidden" name="categorie" value={category} />}
            {city && <input type="hidden" name="ville" value={city} />}
            <button className="min-h-11 shrink-0 rounded-full bg-brand text-white px-4 text-[14px] font-bold sm:px-7">Rechercher</button>
          </form>

          <nav aria-label="Catégories" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:justify-center">
            <Link href={filterHref({ categorie: "" })} aria-current={!category ? "true" : undefined} className={chip(!category)}>
              <Icon d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.5l6.3-.8z" className="h-4 w-4" /> Tous
            </Link>
            {CATEGORIES.map((c) => (
              <Link key={c.key} href={filterHref({ categorie: c.key })} aria-current={category === c.key ? "true" : undefined} className={chip(category === c.key)}>
                <Icon d={c.icon} className="h-4 w-4" /> {c.label}
              </Link>
            ))}
          </nav>

          <div className="mb-4 mt-7 flex items-center justify-between gap-3">
            <h2 className="border-l-4 border-brand pl-3 text-[21px] font-extrabold">Événements à venir</h2>
            <Link href="/#evenements" className="shrink-0 py-2 text-[14px] font-bold text-brand">Voir tout</Link>
          </div>

          {cities.length > 1 && (
            <nav aria-label="Villes" className="-mx-4 mb-4 flex gap-5 overflow-x-auto px-4">
              {["", ...cities].map((c) => (
                <Link key={c || "toutes"} href={filterHref({ ville: c })} aria-current={city === c ? "true" : undefined} className={`shrink-0 border-b-2 py-2 text-[14px] font-semibold ${city === c ? "border-brand text-ink" : "border-transparent text-mute"}`}>
                  {c || "Toutes les villes"}
                </Link>
              ))}
            </nav>
          )}

          {shown.length === 0 ? (
            <p className="rounded-2xl border border-gray-200 p-8 text-center text-mute">
              {events.length === 0 ? "Aucun événement pour le moment. Revenez bientôt !" : "Aucun événement ne correspond. Essayez une autre recherche ou touchez « Voir tout »."}
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {shown.map((e, index) => {
                const buyable = e.ticketTypes.filter((t) => remaining(t) > 0 && !t.soldOutOverride);
                const from = buyable.length ? Math.min(...buyable.map((t) => t.price)) : null;
                const badges = toPublicBadges(e.badges);
                const cap = e.ticketTypes.reduce((a, t) => a + t.quantity, 0);
                const left = e.ticketTypes.reduce((a, t) => a + Math.max(remaining(t), 0), 0);
                const almostGone = cap > 0 && left > 0 && left / cap <= 0.1;
                return (
                  <li key={e.id} className="tk-up" style={{ animationDelay: `${Math.min(index, 7) * 90}ms` }}>
                    <Link href={`/events/${e.slug}`} className="group flex h-full transition duration-300 hover:shadow-pop motion-safe:hover:-translate-y-1.5 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white hover:border-brand">
                      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#5C0B24] to-[#160309]">
                        {e.posterUrl && (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={e.posterUrl} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl" />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={e.posterUrl} alt={`Affiche : ${e.title}`} loading="lazy" decoding="async" className="relative mx-auto h-full w-full object-contain transition-transform duration-500 motion-safe:group-hover:scale-105" />
                          </>
                        )}
                        <span className="absolute right-3 top-3 rounded-lg bg-brand px-2.5 py-1 text-[12px] font-bold text-white">{categoryOf(e.category).tag}</span>
                        <div className="absolute bottom-2.5 left-2.5 flex max-w-[90%] flex-wrap gap-1.5">
                          {almostGone && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950">Bientôt épuisé</span>}
                          <BadgeRow badges={badges} size="sm" />
                        </div>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="text-[18px] font-extrabold leading-snug">{e.title}</h3>
                        <div className="mt-2 space-y-1 text-[13px] text-mute">
                          <p className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 shrink-0" />
                            <time dateTime={e.startsAt.toISOString()}>{formatEventDate(e.startsAt)}</time>
                          </p>
                          <p className="flex items-center gap-2">
                            <Pin className="h-4 w-4 shrink-0" />
                            {e.venue}, {cityOf(e.city)}
                          </p>
                        </div>
                        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                          <p>
                            {from !== null && <span className="block text-[12px] text-mute">À partir de</span>}
                            <span className="text-[18px] font-extrabold text-brand">{from === null ? "Complet" : fcfa(from)}</span>
                          </p>
                          <span className="flex min-h-11 items-center rounded-full bg-brand px-5 text-[14px] font-bold text-white">{from === null ? "Voir" : "Acheter"}</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <ul className="border-y border-gray-200">
          <li className="mx-auto grid max-w-7xl grid-cols-2 gap-x-3 gap-y-5 px-4 py-6 lg:grid-cols-4">
            {TRUST.map((t) => (
              <span key={t.label} className="flex items-center gap-3 text-[14px] font-semibold">
                <Icon d={t.icon} className="h-7 w-7 shrink-0 text-brand" />
                {t.label}
              </span>
            ))}
          </li>
        </ul>

        <div className="mx-auto grid max-w-7xl gap-6 px-4 pt-8 sm:grid-cols-2">
          <section id="a-propos" className="scroll-mt-20">
            <h2 className="text-[18px] font-extrabold">À propos</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-mute">{settings.site_description}</p>
          </section>
          <section id="contact" className="scroll-mt-20">
            <h2 className="text-[18px] font-extrabold">Contact</h2>
            {process.env.CONTACT_PHONE ? (
              <a href={`tel:${process.env.CONTACT_PHONE.replace(/\s/g, "")}`} className="mt-2 inline-block py-2 text-[16px] font-bold text-brand">{process.env.CONTACT_PHONE}</a>
            ) : (
              <p className="mt-2 text-[14px] text-mute">Retrouvez notre aide dans l’e-mail qui accompagne vos billets.</p>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
