"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { fcfa } from "@/lib/format";
import { sendManualTicketsAction, type SendTicketsResult } from "./send-actions";

export type FormEventOption = {
  id: string;
  title: string;
  dateLabel: string;
  /** « terminé », « brouillon » ou vide */
  note: string;
  ticketTypes: { id: string; name: string; price: number; remaining: number; active: boolean }[];
};

const TONE = {
  ok: "bg-green-50 text-green-800",
  warn: "bg-amber-50 text-amber-900",
  err: "bg-red-50 text-red-800",
} as const;

/** Un seul type de billet encore disponible : on le prépare déjà avec 1 billet. */
function defaultQty(ev: FormEventOption | undefined): Record<string, number> {
  const open = ev?.ticketTypes.filter((t) => t.remaining > 0) ?? [];
  return open.length === 1 ? { [open[0].id]: 1 } : {};
}

export function SendTicketForm({ events, mailReady }: { events: FormEventOption[]; mailReady: boolean }) {
  const [eventId, setEventId] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [result, setResult] = useState<SendTicketsResult | null>(null);
  const [pending, startTransition] = useTransition();

  const event = events.find((e) => e.id === eventId);
  const chosen = event ? event.ticketTypes.filter((t) => (qty[t.id] ?? 0) > 0) : [];
  const count = chosen.reduce((s, t) => s + (qty[t.id] ?? 0), 0);
  const amount = chosen.reduce((s, t) => s + t.price * (qty[t.id] ?? 0), 0);

  function pickEvent(id: string) {
    setEventId(id);
    setQty(defaultQty(events.find((e) => e.id === id)));
    setResult(null);
  }

  function setQuantity(t: FormEventOption["ticketTypes"][number], raw: string) {
    const n = Math.max(0, Math.min(t.remaining, Math.floor(Number(raw) || 0)));
    setQty((q) => ({ ...q, [t.id]: n }));
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event || count === 0 || pending) return;
    const ok = window.confirm(
      `Envoyer ${count} billet${count > 1 ? "s" : ""} à ${email.trim()} ?\n\n${event.title}\n${chosen.map((t) => `${qty[t.id]} × ${t.name}`).join(", ")}\n\nLes billets seront comptés comme vendus (paiement reçu hors plateforme).`,
    );
    if (!ok) return;
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const r = await sendManualTicketsAction(fd);
      setResult(r);
      // les billets existent : on vide le formulaire pour ne pas les renvoyer deux fois par erreur
      if (r.status !== "err") {
        setEmail("");
        setName("");
        setQty(defaultQty(event));
      }
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-5">
      <div>
        <label className="label" htmlFor="event">Événement</label>
        <select id="event" name="event" required value={eventId} onChange={(e) => pickEvent(e.target.value)} className="input">
          <option value="">Choisir un événement…</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title} — {ev.dateLabel}
              {ev.note ? ` (${ev.note})` : ""}
            </option>
          ))}
        </select>
      </div>

      {event && (
        <div>
          <p className="label">Billets à envoyer</p>
          {event.ticketTypes.length === 0 ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
              Cet événement n'a aucun type de billet. Ajoutez-en un dans la page de l'événement d'abord.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {event.ticketTypes.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold">
                      {t.name}
                      {!t.active && <span className="ml-2 text-[11px] font-medium text-slate-400">désactivé sur le site</span>}
                    </p>
                    <p className="text-[12px] text-slate-500">
                      {fcfa(t.price)} · {t.remaining > 0 ? `${t.remaining} restant${t.remaining > 1 ? "s" : ""}` : "épuisé"}
                    </p>
                  </div>
                  <input
                    name={`qty_${t.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={t.remaining}
                    value={qty[t.id] ?? 0}
                    disabled={t.remaining === 0}
                    onChange={(e) => setQuantity(t, e.target.value)}
                    onFocus={(e) => e.target.select()}
                    aria-label={`Nombre de billets ${t.name}`}
                    className="input w-20 text-center"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="email">E-mail du client</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="off"
            placeholder="client@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="name">
            Nom du client <span className="font-normal text-slate-400">(facultatif)</span>
          </label>
          <input id="name" name="name" maxLength={80} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className="input" />
        </div>
      </div>

      {result && (
        <div role={result.status === "err" ? "alert" : "status"} className={`rounded-lg px-4 py-3 text-sm font-semibold ${TONE[result.status]}`}>
          {result.message}
          {result.orderId && (
            <>
              {" "}
              <Link href={`/admin/orders/${result.orderId}`} className="underline">
                Ouvrir la commande
              </Link>
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-[13px] text-slate-600">
          {count > 0 ? (
            <>
              <strong>
                {count} billet{count > 1 ? "s" : ""}
              </strong>{" "}
              · {fcfa(amount)} <span className="text-slate-400">(payé hors plateforme)</span>
            </>
          ) : (
            "Choisissez un événement et au moins un billet."
          )}
        </p>
        <button className="btn btn-primary" disabled={pending || !mailReady || !event || count === 0}>
          {pending ? "Envoi en cours…" : count > 1 ? "Envoyer les billets" : "Envoyer le billet"}
        </button>
      </div>
    </form>
  );
}
