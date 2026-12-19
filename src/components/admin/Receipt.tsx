import { SITE_NAME, SITE_URL } from "@/lib/env";
import { fcfa, formatDateTime, formatEventDate } from "@/lib/format";
import type { ReceiptData, ReceiptTone } from "@/lib/receipt";

const TONE: Record<ReceiptTone, { box: string; text: string }> = {
  green: { box: "bg-emerald-50 border-emerald-200", text: "text-emerald-800" },
  amber: { box: "bg-amber-50 border-amber-200", text: "text-amber-900" },
  gray: { box: "bg-slate-100 border-slate-300", text: "text-slate-700" },
  red: { box: "bg-red-50 border-red-200", text: "text-red-800" },
};
const PILL: Record<ReceiptTone, string> = {
  green: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-900",
  gray: "bg-slate-200 text-slate-700",
  red: "bg-red-100 text-red-800",
};

function Row({ label, children, bold }: { label: string; children: React.ReactNode; bold?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-0.5">
      <span className="text-slate-500">{label}</span>
      <span className={`text-right ${bold ? "font-bold text-slate-900" : "text-slate-800"}`}>{children}</span>
    </div>
  );
}

const Rule = () => <div className="my-3 border-t border-dashed border-slate-300" />;

/** Petit reçu (largeur d'un ticket de caisse), lisible à l'écran, imprimé ou enregistré en PDF. */
export function Receipt({ r }: { r: ReceiptData }) {
  const t = TONE[r.tone];
  return (
    <article className="mx-auto w-full max-w-[400px] rounded-2xl border border-slate-200 bg-white p-5 text-[13px] leading-relaxed shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="text-center">
        <p className="text-[26px] font-extrabold tracking-tight text-slate-900">
          Tik<span className="text-brand">{SITE_NAME.replace(/^Tik/i, "") || "Afrik"}</span>
        </p>
        <p className="mt-1 text-[12px] font-bold tracking-[0.18em] text-slate-500">{r.title}</p>
        <p className="mt-2 font-mono text-[14px] font-bold text-slate-900">{r.number}</p>
        <p className="text-[12px] text-slate-500">Commande du {formatDateTime(r.createdAt)}</p>
      </header>

      <div className={`mt-4 rounded-lg border px-3 py-2.5 text-center ${t.box}`}>
        <p className={`text-[14px] font-extrabold tracking-wide ${t.text}`}>{r.banner}</p>
        <p className={`mt-0.5 text-[12px] ${t.text} opacity-90`}>{r.bannerNote}</p>
        {r.paid && r.paidAt && <p className={`mt-0.5 text-[12px] font-semibold ${t.text}`}>Le {formatDateTime(r.paidAt)}</p>}
      </div>

      <Rule />
      <p className="font-bold text-slate-900">{r.event.title}</p>
      <p className="text-slate-600">{formatEventDate(r.event.startsAt)}</p>
      <p className="text-slate-600">
        {r.event.venue}, {r.event.city}
      </p>

      <Rule />
      <Row label="Client">{r.customer.name ?? "—"}</Row>
      {r.customer.email && <Row label="E-mail">{r.customer.email}</Row>}
      {r.customer.phone && <Row label="Téléphone">{r.customer.phone}</Row>}

      <Rule />
      <div className="space-y-1.5">
        {r.lines.map((l, i) => (
          <div key={i} className="flex items-baseline justify-between gap-3">
            <span className="text-slate-800">
              <strong>{l.quantity}</strong> × {l.name}
              <span className="block text-[12px] text-slate-500">{fcfa(l.unitPrice)} l'unité</span>
            </span>
            <span className="whitespace-nowrap font-semibold text-slate-900">{fcfa(l.total)}</span>
          </div>
        ))}
      </div>

      <Rule />
      {r.discount > 0 && (
        <>
          <Row label="Sous-total">{fcfa(r.subtotal)}</Row>
          <Row label={`Réduction${r.couponCode ? ` (${r.couponCode})` : ""}`}>− {fcfa(r.discount)}</Row>
        </>
      )}
      <Row label={r.paid ? "Montant payé" : "Montant de la commande"} bold>
        <span className="text-[16px]">{fcfa(r.total)}</span>
      </Row>
      {!r.paid && <Row label="Montant encaissé">{fcfa(0)}</Row>}

      <Rule />
      <p className="mb-1.5 text-[12px] font-bold tracking-wide text-slate-500">TRANSACTIONS</p>
      {r.payments.length === 0 ? (
        <p className="text-slate-500">{r.manual ? "Paiement reçu hors plateforme." : "Aucune tentative de paiement enregistrée."}</p>
      ) : (
        <ul className="space-y-2">
          {r.payments.map((p, i) => (
            <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">{p.label}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${PILL[p.tone]}`}>{p.statusLabel}</span>
              </div>
              <p className="break-all font-mono text-[11px] text-slate-500">{p.reference}</p>
              <div className="flex justify-between text-[12px] text-slate-600">
                <span>{formatDateTime(p.at)}</span>
                <span className="font-semibold">{fcfa(p.amount)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {r.manual && r.note && <p className="mt-2 text-[12px] text-slate-500">Note : {r.note}</p>}

      <Rule />
      <footer className="text-center text-[12px] text-slate-500">
        <p className="font-semibold text-slate-700">Merci d'avoir choisi {SITE_NAME} !</p>
        <p>{SITE_URL.replace(/^https?:\/\//, "")}</p>
        <p className="mt-1 text-[11px]">Reçu généré le {formatDateTime(r.issuedAt)}</p>
      </footer>
    </article>
  );
}
