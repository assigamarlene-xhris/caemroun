"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Cart, ClockFilled, X } from "@/components/icons";
import { Countdown } from "@/components/Countdown";
import { CardLogo, MobileMoneyLogo } from "@/components/PaymentLogos";
import { COUNTRIES, DEFAULT_COUNTRY } from "@/lib/countries";
import { fcfa } from "@/lib/format";

type Providers = { geniuspay: boolean; fapshi: boolean };

type Props = {
  providers: Providers;
  token: string;
  backHref: string;
  secondsLeft: number;
  event: { title: string; dateLabel: string; city: string; poster: string | null };
  items: { name: string; qty: number; unit: number }[];
  subtotal: number;
  discount: number;
  total: number;
  menu?: React.ReactNode;
  buyer?: { name: string; email: string };
};

export function CheckoutView({ providers, token, backHref, secondsLeft, event, items, subtotal, discount, total, menu, buyer }: Props) {
  const router = useRouter();
  const [sheet, setSheet] = useState(false);
  const [expired, setExpired] = useState(secondsLeft <= 0);

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-20 bg-white shadow-[0_1px_8px_rgba(0,0,0,.08)]">
        <div className="relative mx-auto flex h-[72px] max-w-2xl items-center justify-center px-4">
          <button
            onClick={() => router.push(backHref)}
            aria-label="Retour à l'événement"
            className="absolute right-4 top-1/2 -translate-y-1/2 p-1"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div className="absolute left-4 top-1/2 -translate-y-1/2">{menu}</div>
          <div className="px-14 text-center">
            <h1 className="text-[15px] font-extrabold leading-tight">Récapitulatif de commande</h1>
            <p className={`mt-0.5 flex items-center justify-center gap-2 text-[13px] ${expired ? "text-brand" : "text-gray-500"}`}>
              <ClockFilled className="h-5 w-5" />
              {expired ? (
                "Temps écoulé"
              ) : (
                <Countdown secondsLeft={secondsLeft} onExpire={() => setExpired(true)} />
              )}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-32 pt-4">
        {expired && (
          <div className="rounded-xl bg-brand-soft p-3 text-center text-sm font-semibold text-brand">
            Le temps de réservation est écoulé.{" "}
            <button onClick={() => router.push(backHref)} className="underline">
              Refaire ma sélection
            </button>
          </div>
        )}

        <section className="flex gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-card">
          <div className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded-lg bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {event.poster && <img src={event.poster} alt="" className="h-full w-full object-cover" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-extrabold uppercase leading-snug">{event.title}</h2>
            <p className="mt-1 flex items-center gap-2 text-[13px] text-gray-500">
              <Calendar className="h-4 w-4 shrink-0" />
              {event.dateLabel}
            </p>
            <p className="text-[13px] text-gray-500">{event.city}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-card">
          <h2 className="flex items-center gap-2 text-[15px] font-extrabold">
            <Cart className="h-5 w-5 text-gray-500" />
            Votre commande
          </h2>
          <ul className="mt-3 space-y-3">
            {items.map((i) => (
              <li key={i.name} className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] uppercase">{i.name}</p>
                  <p className="text-[13px] text-gray-500">
                    {i.qty} × {fcfa(i.unit)}
                  </p>
                </div>
                <p className="whitespace-nowrap text-[13px] text-gray-500">{fcfa(i.qty * i.unit)}</p>
              </li>
            ))}
          </ul>
          {discount > 0 && (
            <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-[13px]">
              <span className="text-gray-500">Sous-total</span>
              <span className="text-gray-500">{fcfa(subtotal)}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="mt-1 flex items-center justify-between text-[15px] text-green-700">
              <span>Réduction coupon</span>
              <span>− {fcfa(discount)}</span>
            </div>
          )}
        </section>

        <section className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white p-4 shadow-card">
          <span className="text-[15px]">Total</span>
          <span className="text-[19px] font-extrabold text-brand">{fcfa(total)}</span>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 bg-white px-4 pb-4 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,.06)]">
        <div className="mx-auto max-w-2xl">
          <button
            onClick={() => setSheet(true)}
            disabled={expired}
            className="w-full rounded-full bg-brand py-3.5 text-[15px] font-bold text-white shadow-lg transition hover:bg-brand-dark disabled:opacity-50"
          >
            Procéder au paiement
          </button>
        </div>
      </div>

      {sheet && <PaymentSheet buyer={buyer} providers={providers} token={token} total={total} onClose={() => setSheet(false)} />}
    </div>
  );
}

/* ───────────── Fenêtre de paiement ───────────── */

function PaymentSheet({ providers, token, total, onClose, buyer }: { buyer?: Props["buyer"]; providers: Providers; token: string; total: number; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [country, setCountry] = useState(DEFAULT_COUNTRY.code);
  const [method, setMethod] = useState<"mobile_money" | "card">("mobile_money");
  const bothProviders = providers.geniuspay && providers.fapshi;
  const [provider, setProvider] = useState<"geniuspay" | "fapshi">(providers.geniuspay ? "geniuspay" : "fapshi");
  const noProvider = !providers.geniuspay && !providers.fapshi;
  const fapshi = provider === "fapshi";
  const [name, setName] = useState(buyer?.name ?? "");
  const [email, setEmail] = useState(buyer?.email ?? "");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dial = COUNTRIES.find((c) => c.code === country)?.dial ?? DEFAULT_COUNTRY.dial;

  const pay = async () => {
    setError(null);
    if (name.trim().length < 2) return setError("Entrez votre nom complet");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Entrez une adresse e-mail valide");
    if (phone.replace(/\D/g, "").length < 6) return setError("Entrez un numéro de téléphone valide");

    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${token}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country, method: fapshi ? "mobile_money" : method, name, email, phone, provider }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Impossible de lancer le paiement");
        setBusy(false);
        return;
      }
      if (json.url) {
        window.location.href = json.url; // page de paiement sécurisée du prestataire
      } else {
        router.push(`/orders/${token}?payment=pending`); // validation sur le téléphone
      }
    } catch {
      setError("Connexion impossible, réessayez");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Paiement"
        onClick={(e) => e.stopPropagation()}
        className="tk-sheet max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[32px] bg-white shadow-sheet"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
          <button
            onClick={() => (step === 2 ? setStep(1) : onClose())}
            className="flex items-center gap-2 text-[15px]"
          >
            <ArrowLeft className="h-5 w-5" /> Retour
          </button>
          <span className="text-[15px] font-extrabold text-brand">{fcfa(total)}</span>
          <button onClick={onClose} aria-label="Fermer">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="px-4 pb-6 pt-4">
          {step === 1 ? (
            <>
              <label htmlFor="country" className="text-[15px] text-gray-600">
                Pays
              </label>
              <select
                id="country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                disabled={fapshi}
                className="mt-2 w-full rounded-full border-2 border-gray-200 bg-white px-4 py-3 text-[15px] outline-none focus:border-brand"
              >
                {COUNTRIES.filter((c) => !fapshi || c.code === "CM").map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>

              {noProvider && (
                <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-900">
                  Le paiement en ligne n'est pas disponible pour le moment. Revenez dans un instant.
                </p>
              )}

              {bothProviders && (
                <div className="mt-4">
                  <p className="text-[13px] text-gray-600">Payer avec</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(
                      [
                        ["geniuspay", "GeniusPay", "Mobile Money, carte"],
                        ["fapshi", "Fapshi", "MTN MoMo, Orange Money"],
                      ] as const
                    ).map(([id, label, hint]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setProvider(id);
                          if (id === "fapshi") {
                            setCountry("CM");
                            setMethod("mobile_money");
                          }
                        }}
                        aria-pressed={provider === id}
                        className={`rounded-xl border-2 px-3 py-2 text-left transition ${
                          provider === id ? "border-brand ring-2 ring-brand-soft" : "border-gray-200"
                        }`}
                      >
                        <span className="block text-[13px] font-bold">{label}</span>
                        <span className="block text-[11px] text-gray-500">{hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex gap-3">
                {(
                  [
                    ["mobile_money", "Mobile Money", <MobileMoneyLogo key="m" />],
                    ["card", "Carte bancaire", <CardLogo key="c" />],
                  ] as const
                )
                  .filter(([id]) => !fapshi || id === "mobile_money")
                  .map(([id, label, logo]) => (
                  <button
                    key={id}
                    onClick={() => setMethod(id)}
                    aria-pressed={method === id}
                    className={`flex w-[128px] flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 text-[13px] font-semibold transition ${
                      method === id ? "border-brand ring-2 ring-brand-soft" : "border-gray-200"
                    }`}
                  >
                    <div className="grid h-[54px] place-items-center">{logo}</div>
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-4 overflow-hidden rounded-sm border border-gray-200 text-[14px]">
                <div className="flex justify-between border-b border-gray-200 px-4 py-2.5 text-gray-500">
                  <span>Sous-total</span>
                  <span>{fcfa(total)}</span>
                </div>
                <div className="flex justify-between px-4 py-2.5 font-extrabold">
                  <span>Total</span>
                  <span>{fcfa(total)}</span>
                </div>
              </div>

              <button
                onClick={() => setStep(2)}
                disabled={noProvider}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3 text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                Continuer <span aria-hidden>»</span>
              </button>
            </>
          ) : (
            <>
              <p className="text-[15px] font-extrabold">Vos informations</p>
              <p className="mt-1 text-[13px] text-gray-500">
                Vos tickets seront affichés après le paiement et envoyés sur ces coordonnées.
              </p>

              <div className="mt-3 space-y-2.5 text-[14px]">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nom complet"
                  autoComplete="name"
                  className="w-full rounded-xl border-2 border-gray-200 px-3 py-3 outline-none focus:border-brand"
                />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Adresse e-mail"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  className="w-full rounded-xl border-2 border-gray-200 px-3 py-3 outline-none focus:border-brand"
                />
                <div className="flex items-stretch overflow-hidden rounded-xl border-2 border-gray-200 focus-within:border-brand">
                  <span className="grid place-items-center bg-gray-100 px-3 font-semibold text-gray-600">+{dial}</span>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={method === "mobile_money" ? "Numéro Mobile Money" : "Numéro de téléphone"}
                    type="tel"
                    autoComplete="tel-national"
                    inputMode="tel"
                    className="min-w-0 flex-1 px-3 py-3 outline-none"
                  />
                </div>
              </div>

              {error && <p className="mt-2 text-[13px] font-semibold text-brand">{error}</p>}

              <button
                onClick={pay}
                disabled={busy}
                className="mt-4 w-full rounded-full bg-brand py-3 text-[15px] font-bold text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {busy ? "Patientez…" : `Payer ${fcfa(total)}`}
              </button>
              <p className="mt-3 text-center text-[13px] text-gray-500">
                Paiement sécurisé par {fapshi ? "Fapshi" : "GeniusPay"}.{" "}
                {method === "mobile_money" && "Vous validerez la transaction avec votre code secret."}
              </p>
            </>
          )}
          {step === 1 && error && <p className="mt-3 text-[14px] font-semibold text-brand">{error}</p>}
        </div>
      </div>
    </div>
  );
}
