import { db } from "./db";
import { MANUAL_NOTE_PREFIX } from "./manual-tickets";

export type ReceiptTone = "green" | "amber" | "gray" | "red";

export type ReceiptData = {
  number: string;
  ref: string;
  status: string;
  tone: ReceiptTone;
  title: string; // « REÇU DE PAIEMENT », « REÇU DE TRANSACTION »…
  banner: string; // « PAYÉ », « NON PAYÉ : COMMANDE EXPIRÉE »…
  bannerNote: string;
  paid: boolean;
  issuedAt: Date;
  createdAt: Date;
  paidAt: Date | null;
  event: { title: string; startsAt: Date; venue: string; city: string };
  customer: { name: string | null; email: string | null; phone: string | null };
  lines: { name: string; quantity: number; unitPrice: number; total: number }[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  total: number;
  payments: { label: string; reference: string; status: string; statusLabel: string; tone: ReceiptTone; amount: number; at: Date }[];
  manual: boolean;
  note: string | null;
};

const PROVIDER: Record<string, string> = { geniuspay: "GeniusPay", fapshi: "Fapshi" };
const METHOD: Record<string, string> = { mobile_money: "Mobile Money", card: "Carte bancaire", inconnu: "" };

function paymentState(s: string): { label: string; tone: ReceiptTone } {
  const v = s.toLowerCase();
  if (v === "completed") return { label: "Réussi", tone: "green" };
  if (v === "failed" || v === "cancelled" || v === "canceled") return { label: "Échoué", tone: "red" };
  if (v === "expired") return { label: "Expiré", tone: "gray" };
  return { label: "En attente", tone: "amber" };
}

/** Données du reçu d'une commande, quel que soit son statut (payée, en attente, expirée, annulée…). */
export async function getReceiptData(orderId: string): Promise<ReceiptData | null> {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: { event: true, coupon: true, items: true, payments: { orderBy: { createdAt: "asc" } } },
  });
  if (!o) return null;

  const when = (d: Date | null | undefined) => d;
  const base = { number: `REC-${o.ref}`, ref: o.ref, status: o.status as string };
  let head: Pick<ReceiptData, "tone" | "title" | "banner" | "bannerNote">;
  switch (o.status as string) {
    case "PAID":
      head = { tone: "green", title: "REÇU DE PAIEMENT", banner: "PAYÉ", bannerNote: "Paiement confirmé : les billets ont été émis." };
      break;
    case "PENDING":
      head = { tone: "amber", title: "REÇU DE TRANSACTION", banner: "EN ATTENTE DE PAIEMENT", bannerNote: "Aucun paiement validé pour le moment. Ce document n'atteste pas d'un paiement." };
      break;
    case "EXPIRED":
      head = { tone: "gray", title: "REÇU DE TRANSACTION", banner: "NON PAYÉ : COMMANDE EXPIRÉE", bannerNote: "Le délai de paiement est dépassé, les places ont été remises en vente. Ce document n'atteste pas d'un paiement." };
      break;
    case "CANCELLED":
      head = { tone: "gray", title: "REÇU DE TRANSACTION", banner: "COMMANDE ANNULÉE", bannerNote: "Commande annulée : aucun billet émis. Ce document n'atteste pas d'un paiement." };
      break;
    default:
      head = { tone: "red", title: "REÇU DE TRANSACTION", banner: "PAIEMENT REÇU : À REMBOURSER", bannerNote: "Le paiement est arrivé après l'expiration et il n'y avait plus de places : remboursement à effectuer." };
  }

  return {
    ...base,
    ...head,
    paid: o.status === "PAID",
    issuedAt: new Date(),
    createdAt: o.createdAt,
    paidAt: when(o.paidAt) ?? null,
    event: { title: o.event.title, startsAt: o.event.startsAt, venue: o.event.venue, city: o.event.city },
    customer: { name: o.customerName, email: o.customerEmail, phone: o.customerPhone },
    lines: o.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, total: i.unitPrice * i.quantity })),
    subtotal: o.subtotal,
    discount: o.discount,
    couponCode: o.coupon?.code ?? null,
    total: o.total,
    payments: o.payments.map((p) => {
      const st = paymentState(p.status);
      const provider = PROVIDER[p.provider] ?? p.provider;
      const method = METHOD[p.method] ?? p.method;
      return { label: [provider, method].filter(Boolean).join(" · "), reference: p.reference, status: p.status, statusLabel: st.label, tone: st.tone, amount: p.amount, at: p.createdAt };
    }),
    // commande créée à la main (envoi de billets) ou paiement confirmé à la main : pas de paiement en ligne à lister
    manual: (o.adminNote ?? "").startsWith(MANUAL_NOTE_PREFIX) || (o.adminNote ?? "").startsWith("Confirmée manuellement"),
    note: o.adminNote ?? null,
  };
}
