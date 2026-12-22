"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  Calendar,
  ChevronDown,
  ClockOutline,
  Heart,
  Minus,
  OctagonX,
  Organizer,
  Pin,
  Plus,
  Share,
  Tag,
  X,
} from "@/components/icons";
import { BadgeRow } from "@/components/BadgeChip";
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { PublicBadge } from "@/lib/badges";
import { TAGS, type TagKey } from "@/lib/tags";
import { fcfa, pad2 } from "@/lib/format";

type TicketState = "sold_out" | "almost" | "limited" | "available" | "not_started" | "ended";

type Ticket = {
  id: string;
  name: string;
  price: number;
  details: string;
  maxPerOrder: number;
  state: TicketState;
  badges: PublicBadge[];
  tags: TagKey[];
};

type EventData = {
  id: string;
  slug: string;
  title: string;
  dateLabel: string;
  venue: string;
  mapsUrl: string;
  organizer: string;
  poster: string | null;
  description: string;
  conditions: string;
  badges: PublicBadge[];
  startsAtIso: string;
};

type Tab = "tickets" | "details" | "conditions";

export function EventView({ event, tickets, draft, menu }: { event: EventData; tickets: Ticket[]; draft: boolean; menu?: React.ReactNode }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("tickets");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [fav, setFav] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showTop, setShowTop] = useState(false);

  // coupon
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const items = useMemo(
    () => tickets.filter((t) => (qty[t.id] ?? 0) > 0).map((t) => ({ ticketTypeId: t.id, quantity: qty[t.id] })),
    [tickets, qty],
  );
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = tickets.reduce((s, t) => s + t.price * (qty[t.id] ?? 0), 0);
  const total = Math.max(0, subtotal - (coupon?.discount ?? 0));

  useEffect(() => {
    try {
      setFav(localStorage.getItem(`tikafrik:fav:${event.slug}`) === "1");
      setSubscribed(localStorage.getItem(`tikafrik:sub:${event.organizer}`) === "1");
    } catch {
      /* stockage indisponible */
    }
  }, [event.slug, event.organizer]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(id);
  }, [toast]);

  const toggleFav = () => {
    const next = !fav;
    setFav(next);
    try {
      localStorage.setItem(`tikafrik:fav:${event.slug}`, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  const toggleSub = () => {
    const next = !subscribed;
    setSubscribed(next);
    try {
      localStorage.setItem(`tikafrik:sub:${event.organizer}`, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: event.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setToast("Lien copié");
    } catch {
      /* partage annulé */
    }
  };

  const change = (t: Ticket, delta: number) => {
    setError(null);
    setQty((q) => {
      const next = Math.min(t.maxPerOrder, Math.max(0, (q[t.id] ?? 0) + delta));
      return { ...q, [t.id]: next };
    });
  };

  const validateCoupon = useCallback(
    async (code: string, silent = false) => {
      if (!code.trim() || items.length === 0) return;
      try {
        const res = await fetch("/api/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId: event.id, code, items }),
        });
        const json = await res.json();
        if (!res.ok) {
          setCoupon(null);
          setCouponError(json.error ?? "Code invalide");
          return;
        }
        setCoupon({ code: json.code, discount: json.discount });
        setCouponError(null);
      } catch {
        if (!silent) setCouponError("Connexion impossible, réessayez");
      }
    },
    [event.id, items],
  );

  // Recalcule la réduction quand les quantités changent
  const itemsKey = JSON.stringify(items);
  useEffect(() => {
    if (coupon) validateCoupon(coupon.code, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: event.id, items, couponCode: coupon?.code ?? null }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Une erreur est survenue");
        router.refresh();
        return;
      }
      router.push(json.status === "PAID" ? `/orders/${json.token}` : `/checkout/${json.token}`);
    } catch {
      setError("Connexion impossible, réessayez");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setQty({});
    setCoupon(null);
    setCouponOpen(false);
    setError(null);
  };

  const sheetOpen = count > 0;

  return (
    <div className="min-h-screen bg-white lg:!pb-12" style={{ paddingBottom: sheetOpen ? 360 : 96 }}>
      {/* barre du haut */}
      <header className="sticky top-0 z-30 bg-white shadow-[0_1px_8px_rgba(0,0,0,.08)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-3">
          {menu}
          <button
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
            aria-label="Retour"
            className="-ml-1 p-1"
          >
            <ArrowLeft className="h-7 w-7" />
          </button>
          </div>
          <div className="flex items-center gap-5">
            <ThemeToggle className="border-transparent" />
            <button onClick={share} aria-label="Partager">
              <Share className="h-6 w-6" />
            </button>
            <button onClick={toggleFav} aria-label="Ajouter aux favoris" aria-pressed={fav}>
              <Heart filled={fav} className={`h-7 w-7 ${fav ? "text-brand" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-7 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-10 lg:px-8">
        {draft && (
          <p className="mb-4 rounded-lg bg-amber-100 lg:col-span-2 px-3 py-2 text-sm font-semibold text-amber-900">
            Aperçu : cet événement n'est pas encore publié.
          </p>
        )}

        <div className="tk-up">
        <BadgeRow badges={event.badges} className="mb-2.5" />
        <h1 className="text-[20px] font-extrabold uppercase leading-tight lg:text-[32px]">{event.title}</h1>

        <div className="mt-6 space-y-4 text-[15px]">
          <p className="flex items-center gap-3 text-ink/90">
            <Calendar className="h-6 w-6 shrink-0 text-gray-500" />
            <time dateTime={event.startsAtIso}>{event.dateLabel}</time>
          </p>
          <p className="flex items-start gap-3 text-ink/90">
            <Pin className="mt-0.5 h-6 w-6 shrink-0 text-gray-500" />
            <span>
              {event.venue}
              <a
                href={event.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-[13px] font-bold text-brand transition hover:border-brand sm:ml-3 sm:mt-0"
              >
                <Pin className="h-4 w-4" />
                Voir sur Google Maps
              </a>
            </span>
          </p>
          <div className="flex items-center gap-3">
            <Organizer className="h-6 w-6 shrink-0 text-gray-500" />
            <span className="text-[17px] font-extrabold text-brand">{event.organizer}</span>
            <button
              onClick={toggleSub}
              className="rounded-full bg-[#1d232b] px-5 py-2.5 text-[14px] font-medium text-white"
            >
              {subscribed ? "Abonné ✓" : "S'abonner"}
            </button>
          </div>
        </div>

        {/* affiche */}
        <div className="relative mt-5 aspect-video w-full overflow-hidden border border-gray-200 bg-gray-100 shadow-card">
          {event.poster && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={event.poster} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-80 blur-2xl" />
              <div className="relative z-10 flex h-full items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={event.poster} alt={`Affiche : ${event.title}`} fetchPriority="high" className="h-full object-contain" />
              </div>
            </>
          )}
        </div>

        </div>

        {/* onglets */}
        <div className="tk-up [animation-delay:150ms] lg:mt-0 mt-7 overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div role="tablist" className="flex items-stretch border-b-2 border-gray-200 bg-[#F6F7F8]">
            {(
              [
                ["tickets", "Tickets"],
                ["details", "Détails"],
                ["conditions", "Conditions"],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex flex-1 flex-col items-center justify-center gap-1.5 rounded-t-xl px-1 py-4 text-[16px] font-semibold transition ${
                  tab === id ? "bg-white text-brand" : "bg-tab text-gray-500"
                }`}
              >
                {label}
                {id === "conditions" && event.conditions && (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-[#D9A514] text-[11px] font-extrabold text-white">
                    !
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5">
            {tab === "tickets" && (
              <div className="space-y-4">
                {tickets.length === 0 && <p className="py-6 text-center text-mute">Les tickets seront bientôt disponibles.</p>}
                {tickets.map((t) => (
                  <TicketCard key={t.id} t={t} value={qty[t.id] ?? 0} onChange={(d) => change(t, d)} />
                ))}
              </div>
            )}
            {tab === "details" && (
              <p className="whitespace-pre-line py-2 text-[15px] leading-relaxed">
                {event.description || "Aucune description pour le moment."}
              </p>
            )}
            {tab === "conditions" && (
              <p className="whitespace-pre-line py-2 text-[15px] leading-relaxed">
                {event.conditions || "Aucune condition particulière."}
              </p>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />

      {/* retour en haut */}
      {showTop && !sheetOpen && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Retour en haut"
          className="fixed bottom-6 right-4 z-20 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-white shadow-lg"
        >
          <ArrowUp className="h-7 w-7" />
        </button>
      )}

      {/* panier */}
      {sheetOpen && (
        <div className="tk-sheet fixed inset-x-0 bottom-0 z-40 mx-auto max-w-2xl rounded-t-[28px] bg-white px-5 pb-6 pt-5 shadow-sheet lg:left-auto lg:right-6 lg:bottom-6 lg:mx-0 lg:max-h-[80vh] lg:w-96 lg:overflow-y-auto lg:rounded-3xl lg:border lg:border-gray-200">
          <div className="flex items-center justify-between">
            <span className="text-[17px] text-gray-500">Total</span>
            <div className="flex items-center gap-4">
              <span className="rounded-full bg-brand-soft px-4 py-2 text-[15px] font-bold text-brand">
                {pad2(count)} tickets
              </span>
              <button onClick={reset} aria-label="Vider la sélection">
                <X className="h-7 w-7 text-gray-700" />
              </button>
            </div>
          </div>

          <p className="mt-1 text-[26px] font-extrabold leading-tight text-brand">
            {fcfa(total)}
            {coupon && coupon.discount > 0 && (
              <span className="ml-3 align-middle text-[14px] font-semibold text-gray-400 line-through">{fcfa(subtotal)}</span>
            )}
          </p>

          <button
            onClick={() => setCouponOpen((o) => !o)}
            className="mt-3 flex w-full items-center gap-3 py-2 text-left text-[16px]"
            aria-expanded={couponOpen}
          >
            <Tag className="h-6 w-6 text-gray-700" />
            <span className="flex-1">{coupon ? `Coupon ${coupon.code} appliqué` : "J'ai un code coupon"}</span>
            <ChevronDown className={`h-6 w-6 text-gray-500 transition ${couponOpen ? "rotate-180" : ""}`} />
          </button>

          {couponOpen && (
            <div className="pb-2">
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="CODE"
                  autoCapitalize="characters"
                  className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-[14px] uppercase outline-none focus:border-brand"
                />
                <button
                  onClick={() => validateCoupon(couponInput)}
                  className="rounded-lg bg-[#1d232b] px-5 text-[14px] font-bold text-white"
                >
                  Appliquer
                </button>
              </div>
              {couponError && <p className="mt-1.5 text-sm font-semibold text-brand">{couponError}</p>}
              {coupon && !couponError && (
                <p className="mt-1.5 text-sm font-semibold text-green-700">Vous économisez {fcfa(coupon.discount)}.</p>
              )}
            </div>
          )}

          {error && <p className="mb-2 text-center text-sm font-semibold text-brand">{error}</p>}

          <button
            onClick={submit}
            disabled={busy}
            className="mt-2 w-full rounded-lg bg-brand py-4 text-[18px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
          >
            {busy ? "Patientez…" : "Continuer"}
          </button>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1d232b] px-5 py-2.5 text-sm font-semibold text-white">
          {toast}
        </div>
      )}
    </div>
  );
}

/* ───────────── Carte d'un type de ticket ───────────── */

function Badge({ state }: { state: TicketState }) {
  const base = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-bold";
  switch (state) {
    case "sold_out":
      return (
        <span className={`${base} bg-soldout text-white`}>
          <OctagonX className="h-5 w-5" /> Sold out
        </span>
      );
    case "limited":
      return (
        <span className={`${base} bg-limited text-white`}>
          <ClockOutline className="h-5 w-5" /> Places limitées
        </span>
      );
    case "almost":
      return (
        <span className={`${base} bg-soon text-[#4A3B00]`}>
          <AlertTriangle className="h-5 w-5" /> Bientôt épuisé
        </span>
      );
    case "not_started":
      return <span className={`${base} bg-gray-200 text-gray-600`}>Bientôt en vente</span>;
    case "ended":
      return <span className={`${base} bg-gray-200 text-gray-600`}>Ventes terminées</span>;
    default:
      return null;
  }
}

function TicketCard({ t, value, onChange }: { t: Ticket; value: number; onChange: (delta: number) => void }) {
  const [open, setOpen] = useState(false);
  const buyable = t.state === "available" || t.state === "limited" || t.state === "almost";

  return (
    <div className="rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-card">
      <div className="flex min-h-[36px] items-center justify-between gap-3">
        <h3 className="text-[17px] font-extrabold uppercase">{t.name}</h3>
        <Badge state={t.state} />
      </div>
      {(t.tags.length > 0 || t.badges.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {t.tags.map((k) => (
            <span key={k} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${TAGS[k].chip}`}>
              {TAGS[k].label}
            </span>
          ))}
          <BadgeRow badges={t.badges} size="sm" />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[20px] font-extrabold">{fcfa(t.price)}</p>
        {buyable ? (
          <div className="flex items-center gap-2 rounded-full border-2 border-gray-200 p-1">
            <button
              onClick={() => onChange(-1)}
              disabled={value === 0}
              aria-label={`Retirer un ticket ${t.name}`}
              className="grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-gray-700 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-7 text-center text-[17px] font-extrabold" aria-live="polite">
              {value}
            </span>
            <button
              onClick={() => onChange(1)}
              disabled={value >= t.maxPerOrder}
              aria-label={`Ajouter un ticket ${t.name}`}
              className="grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-gray-700 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        ) : (
          t.state === "sold_out" && <span className="text-[17px] font-medium text-brand">Sold out</span>
        )}
      </div>

      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="mt-3 flex items-center gap-1.5 text-[16px] font-medium text-brand"
      >
        Détails du ticket
        <ChevronDown className={`h-5 w-5 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-gray-600">
          {t.details || "Aucun détail supplémentaire pour ce ticket."}
        </p>
      )}
    </div>
  );
}
