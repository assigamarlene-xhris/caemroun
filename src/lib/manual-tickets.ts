import { db } from "./db";
import { RESERVATION_MINUTES } from "./env";
import { formatDateTime } from "./format";
import { newOrderRef, newToken } from "./ids";
import { mailConfigured } from "./mail";
import { cancelPendingOrder, markOrderPaid, OrderError, releaseExpiredOrders } from "./orders";
import { sendOrderTicketsEmail } from "./ticket-email";

/** Début de la note des commandes créées à la main : sert à les retrouver dans l'historique de la page. */
export const MANUAL_NOTE_PREFIX = "Envoi manuel";
/** Au-delà, l'e-mail devient trop lourd (une image + un QR code par billet). */
export const MAX_TICKETS_PER_SEND = 20;

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export type ManualSendInput = {
  eventId: string;
  email: string;
  name?: string | null;
  items: { ticketTypeId: string; quantity: number }[];
  /** E-mail de l'admin connecté, gardé dans la note de la commande */
  adminEmail: string;
};

export type ManualSendResult = {
  orderId: string;
  ref: string;
  tickets: number;
  emailSent: boolean;
  emailError?: string;
};

/**
 * Envoie des billets à un client qui a payé en dehors de la plateforme (espèces, Mobile Money direct…).
 *
 * On crée une vraie commande payée avec de vrais tickets (codes + QR codes) : le contrôle d'entrée les reconnaît
 * et le stock est décompté, exactement comme pour une confirmation manuelle d'une commande du site.
 * Réutilise `markOrderPaid` (génération des tickets, stock, commission des organisateurs) puis l'e-mail habituel.
 */
export async function sendManualTickets(input: ManualSendInput): Promise<ManualSendResult> {
  const email = input.email.trim().toLowerCase();
  const name = input.name?.trim().slice(0, 80) || null;
  if (!isEmail(email) || email.length > 200) throw new OrderError("Adresse e-mail invalide.");
  // on vérifie avant de créer quoi que ce soit : pas de commande orpheline si l'envoi est impossible
  if (!mailConfigured()) {
    throw new OrderError("L'envoi d'e-mails n'est pas configuré (SMTP_HOST, SMTP_USER, SMTP_PASS) : aucun billet n'a été créé.");
  }

  const wanted = new Map<string, number>();
  for (const it of input.items) {
    if (!Number.isInteger(it.quantity) || it.quantity < 1) continue;
    wanted.set(it.ticketTypeId, (wanted.get(it.ticketTypeId) ?? 0) + it.quantity);
  }
  const count = [...wanted.values()].reduce((a, b) => a + b, 0);
  if (count === 0) throw new OrderError("Choisissez au moins un billet.");
  if (count > MAX_TICKETS_PER_SEND) throw new OrderError(`Maximum ${MAX_TICKETS_PER_SEND} billets par envoi.`);

  // les réservations expirées bloquent des places : on les libère avant de compter le stock
  await releaseExpiredOrders();

  const event = await db.event.findUnique({ where: { id: input.eventId }, include: { ticketTypes: true } });
  if (!event) throw new OrderError("Événement introuvable.", 404);

  const lines = [...wanted].map(([id, qty]) => {
    const tt = event.ticketTypes.find((t) => t.id === id);
    if (!tt) throw new OrderError("Ce type de billet n'appartient pas à cet événement.");
    return { tt, qty };
  });
  const subtotal = lines.reduce((s, l) => s + l.tt.price * l.qty, 0);

  // 1) réservation atomique des places + création de la commande (en attente, pour quelques minutes)
  const order = await db.$transaction(async (tx) => {
    for (const { tt, qty } of lines) {
      const n = await tx.$executeRaw`
        UPDATE "TicketType"
        SET "reserved" = "reserved" + ${qty}::int
        WHERE "id" = ${tt.id}
          AND "eventId" = ${event.id}
          AND "quantity" - "sold" - "reserved" >= ${qty}::int`;
      if (n === 0) {
        throw new OrderError(
          `Plus assez de places pour « ${tt.name} ». Si ces places existent vraiment, augmentez la quantité de ce ticket dans l'événement.`,
          409,
        );
      }
    }
    return tx.order.create({
      data: {
        token: newToken(),
        ref: newOrderRef(),
        eventId: event.id,
        subtotal,
        discount: 0,
        total: subtotal,
        customerName: name,
        customerEmail: email,
        // si la suite échoue, la réservation expire d'elle-même et les places reviennent
        expiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60_000),
        items: {
          create: lines.map(({ tt, qty }) => ({ ticketTypeId: tt.id, name: tt.name, unitPrice: tt.price, quantity: qty })),
        },
      },
    });
  });

  // 2) paiement reçu hors plateforme : la réservation devient une vente et les billets sont créés
  try {
    const paid = await markOrderPaid(order.id, {
      note: `${MANUAL_NOTE_PREFIX} par ${input.adminEmail} le ${formatDateTime(new Date())} : billets envoyés à ${email} (paiement reçu hors plateforme).`,
      noEmail: true,
    });
    if (paid.refundRequired) throw new OrderError("Plus assez de places.", 409);
  } catch (e) {
    await cancelPendingOrder(order.id).catch(() => undefined);
    throw e;
  }

  // 3) e-mail avec les billets. Un échec ne défait pas la vente : l'admin peut renvoyer depuis la commande.
  try {
    await sendOrderTicketsEmail(order.id, { force: true });
    return { orderId: order.id, ref: order.ref, tickets: count, emailSent: true };
  } catch (e) {
    console.error("[mail] envoi manuel impossible", order.id, e);
    return {
      orderId: order.id,
      ref: order.ref,
      tickets: count,
      emailSent: false,
      emailError: e instanceof Error ? e.message : "erreur inconnue",
    };
  }
}
