import type { Coupon, TicketType } from "@prisma/client";
import { db } from "./db";
import { MIN_PAYMENT, RESERVATION_MINUTES } from "./env";
import { fapshiGetStatus } from "./fapshi";
import { commissionOf, effectiveRate } from "./commission";
import { getSettings } from "./settings";
import { sendOrderTicketsEmail } from "./ticket-email";
import { gpGetPayment } from "./geniuspay";
import { newOrderRef, newTicketCode, newToken } from "./ids";

export class OrderError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

class StockLostError extends Error {}

/* ───────────── Disponibilité d'un type de ticket ───────────── */

export type Availability = "sold_out" | "almost" | "limited" | "available" | "not_started" | "ended";

export function remaining(t: Pick<TicketType, "quantity" | "sold" | "reserved">) {
  return Math.max(0, t.quantity - t.sold - t.reserved);
}

export function availability(t: TicketType, now = new Date()): Availability {
  if (t.salesStart && t.salesStart > now) return "not_started";
  if (t.salesEnd && t.salesEnd < now) return "ended";
  const left = remaining(t);
  if (t.soldOutOverride || left <= 0) return "sold_out";
  if (left <= Math.max(1, Math.ceil(t.quantity * 0.1))) return "almost"; // « Bientôt épuisé »
  if (left <= Math.ceil(t.quantity * 0.3)) return "limited"; // « Places limitées »
  return "available";
}

export const isBuyable = (a: Availability) => a === "available" || a === "limited" || a === "almost";

/* ───────────── Coupons ───────────── */

export async function resolveCoupon(code: string | null | undefined, eventId: string, subtotal: number) {
  const clean = code?.trim().toUpperCase();
  if (!clean) return null;
  const coupon = await db.coupon.findUnique({ where: { code: clean } });
  if (!coupon || !coupon.active) throw new OrderError("Code coupon invalide");
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new OrderError("Ce code coupon a expiré");
  if (coupon.eventId && coupon.eventId !== eventId) throw new OrderError("Ce code ne s'applique pas à cet événement");
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
    throw new OrderError("Ce code coupon a atteint sa limite d'utilisation");
  }
  return { coupon, discount: computeDiscount(coupon, subtotal) };
}

function computeDiscount(c: Coupon, subtotal: number) {
  const raw = c.type === "PERCENT" ? Math.floor((subtotal * Math.min(c.value, 100)) / 100) : c.value;
  return Math.max(0, Math.min(raw, subtotal));
}

/* ───────────── Création d'une commande (avec réservation) ───────────── */

export type OrderInput = {
  eventId: string;
  items: { ticketTypeId: string; quantity: number }[];
  couponCode?: string | null;
};

/** Calcule les lignes et le total sans rien réserver (utilisé aussi pour valider un coupon). */
export async function priceOrder(input: OrderInput) {
  const wanted = new Map<string, number>();
  for (const it of input.items) {
    if (!Number.isInteger(it.quantity) || it.quantity < 1) continue;
    wanted.set(it.ticketTypeId, (wanted.get(it.ticketTypeId) ?? 0) + it.quantity);
  }
  if (wanted.size === 0) throw new OrderError("Sélectionnez au moins un ticket");

  const event = await db.event.findUnique({ where: { id: input.eventId }, include: { ticketTypes: true } });
  if (!event || !event.published) throw new OrderError("Événement introuvable", 404);
  if (event.startsAt.getTime() + 12 * 3600_000 < Date.now()) {
    throw new OrderError("Les ventes sont terminées pour cet événement", 410);
  }

  const now = new Date();
  const lines = [...wanted].map(([id, qty]) => {
    const tt = event.ticketTypes.find((t) => t.id === id && t.active);
    if (!tt) throw new OrderError("Ticket introuvable", 404);
    if (!isBuyable(availability(tt, now))) throw new OrderError(`« ${tt.name} » n'est plus disponible`, 409);
    if (qty > tt.maxPerOrder) throw new OrderError(`Maximum ${tt.maxPerOrder} tickets « ${tt.name} » par commande`);
    return { tt, qty };
  });

  const subtotal = lines.reduce((s, l) => s + l.tt.price * l.qty, 0);
  const resolved = await resolveCoupon(input.couponCode, event.id, subtotal);
  const discount = resolved?.discount ?? 0;
  const total = subtotal - discount;
  if (total > 0 && total < MIN_PAYMENT) {
    throw new OrderError(`Le montant minimum de paiement est de ${MIN_PAYMENT} F CFA`);
  }
  return { event, lines, subtotal, discount, total, coupon: resolved?.coupon ?? null };
}

export async function createOrder(input: OrderInput) {
  await releaseExpiredOrders();
  const priced = await priceOrder(input);
  const { event, lines, subtotal, discount, total, coupon } = priced;

  const order = await db.$transaction(async (tx) => {
    // Réservation atomique : la condition dans le WHERE empêche toute survente
    for (const { tt, qty } of lines) {
      const n = await tx.$executeRaw`
        UPDATE "TicketType"
        SET "reserved" = "reserved" + ${qty}::int
        WHERE "id" = ${tt.id}
          AND "active" = true
          AND "soldOutOverride" = false
          AND "quantity" - "sold" - "reserved" >= ${qty}::int`;
      if (n === 0) throw new OrderError(`Plus assez de places pour « ${tt.name} »`, 409);
    }
    return tx.order.create({
      data: {
        token: newToken(),
        ref: newOrderRef(),
        eventId: event.id,
        subtotal,
        discount,
        total,
        couponId: coupon?.id ?? null,
        expiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60_000),
        items: {
          create: lines.map(({ tt, qty }) => ({ ticketTypeId: tt.id, name: tt.name, unitPrice: tt.price, quantity: qty })),
        },
      },
    });
  });

  // Commande gratuite (coupon 100 % ou ticket à 0) : pas de paiement à faire
  if (total === 0) await markOrderPaid(order.id, { note: "Commande gratuite" });
  return order;
}

/* ───────────── Libération des réservations expirées ───────────── */

async function releaseOrder(orderId: string, to: "EXPIRED" | "CANCELLED", onlyIfExpired: boolean) {
  await db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING", ...(onlyIfExpired ? { expiresAt: { lt: new Date() } } : {}) },
      data: { status: to },
    });
    if (claimed.count === 0) return;
    const items = await tx.orderItem.findMany({ where: { orderId } });
    for (const it of items) {
      await tx.$executeRaw`
        UPDATE "TicketType"
        SET "reserved" = GREATEST("reserved" - ${it.quantity}::int, 0)
        WHERE "id" = ${it.ticketTypeId}`;
    }
  });
}

export async function releaseExpiredOrders(limit = 100) {
  const expired = await db.order.findMany({
    where: { status: "PENDING", expiresAt: { lt: new Date() } },
    select: { id: true },
    take: limit,
  });
  for (const { id } of expired) await releaseOrder(id, "EXPIRED", true);
  return expired.length;
}

export async function cancelPendingOrder(orderId: string) {
  await releaseOrder(orderId, "CANCELLED", false);
}

/* ───────────── Confirmation d'un paiement ───────────── */

export async function markOrderPaid(orderId: string, opts: { note?: string; noEmail?: boolean } = {}) {
  // Commission de TikAfrik, figée au moment du paiement (un changement de taux plus tard ne touche pas les ventes passées)
  let commission: { commissionRate: number; commissionAmount: number } | null = null;
  const meta = await db.order.findUnique({
    where: { id: orderId },
    select: { total: true, event: { select: { organizerId: true, organizer: { select: { commissionRate: true } } } } },
  });
  if (meta?.event.organizerId) {
    const rate = effectiveRate(meta.event.organizer?.commissionRate, await getSettings());
    commission = { commissionRate: rate, commissionAmount: commissionOf(meta.total, rate) };
  }

  try {
    const result = await db.$transaction(async (tx) => {
      // Verrou sur la ligne : webhook + vérification manuelle ne peuvent pas passer en même temps
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!order) throw new OrderError("Commande introuvable", 404);
      if (order.status === "PAID") return { already: true };

      await tx.order.update({
        where: { id: orderId },
        data: { status: "PAID", paidAt: new Date(), ...(commission ?? {}), ...(opts.note ? { adminNote: opts.note } : {}) },
      });

      for (const it of order.items) {
        if (order.status === "PENDING") {
          // la réservation devient une vente
          await tx.$executeRaw`
            UPDATE "TicketType"
            SET "reserved" = GREATEST("reserved" - ${it.quantity}::int, 0), "sold" = "sold" + ${it.quantity}::int
            WHERE "id" = ${it.ticketTypeId}`;
        } else {
          // Paiement reçu après expiration : on reprend des places seulement s'il en reste
          const n = await tx.$executeRaw`
            UPDATE "TicketType"
            SET "sold" = "sold" + ${it.quantity}::int
            WHERE "id" = ${it.ticketTypeId} AND "quantity" - "sold" - "reserved" >= ${it.quantity}::int`;
          if (n === 0) throw new StockLostError();
        }
      }

      const tickets = order.items.flatMap((it) =>
        Array.from({ length: it.quantity }, () => ({ orderId, ticketTypeId: it.ticketTypeId, code: newTicketCode() })),
      );
      await tx.ticket.createMany({ data: tickets });
      if (order.couponId) {
        await tx.coupon.update({ where: { id: order.couponId }, data: { usedCount: { increment: 1 } } });
      }
      return { already: false };
    });
    if (!result.already && !opts.noEmail) {
      // Un échec d'e-mail ne doit jamais annuler une vente : on le journalise, l'admin peut renvoyer le message
      await sendOrderTicketsEmail(orderId).catch((e) => console.error("[mail] envoi des tickets impossible", orderId, e));
    }
    return { ...result, refundRequired: false };
  } catch (e) {
    if (e instanceof StockLostError) {
      await db.order.updateMany({
        where: { id: orderId, status: { not: "PAID" } },
        data: {
          status: "REFUND_REQUIRED",
          paidAt: new Date(),
          adminNote:
            "Paiement reçu après l'expiration de la réservation, et il ne reste plus assez de places : rembourser le client.",
        },
      });
      return { already: false, refundRequired: true };
    }
    throw e;
  }
}

/* ───────────── Statut renvoyé par GeniusPay (webhook ou vérification) ───────────── */

function normalizeStatus(s: string) {
  const v = s.toLowerCase();
  // GeniusPay : success / completed — Fapshi : SUCCESSFUL
  return v === "success" || v === "succeeded" || v === "successful" || v === "paid" ? "completed" : v;
}

export async function applyGatewayStatus(
  reference: string,
  rawStatus: string,
  amount?: number | null,
  orderToken?: string | null,
  provider: "geniuspay" | "fapshi" = "geniuspay",
) {
  let payment = await db.payment.findUnique({ where: { reference } });
  if (!payment && orderToken) {
    // le webhook peut arriver avant que le paiement soit enregistré chez nous
    const order = await db.order.findUnique({ where: { token: orderToken } });
    if (order) {
      payment = await db.payment.create({
        data: { orderId: order.id, reference, provider, amount: order.total, method: "inconnu", status: "pending" },
      });
    }
  }
  if (!payment) return { found: false as const, paid: false };

  const status = normalizeStatus(rawStatus);
  const order = await db.order.findUniqueOrThrow({ where: { id: payment.orderId } });

  if (status === "completed") {
    if (amount != null && Math.abs(Number(amount) - order.total) > 1) {
      await db.payment.update({ where: { id: payment.id }, data: { status: "amount_mismatch" } });
      await db.order.update({
        where: { id: order.id },
        data: {
          adminNote: `Montant reçu (${amount}) différent du montant attendu (${order.total}) pour ${reference}. Vérifier chez le prestataire de paiement, puis marquer payée manuellement si tout est bon.`,
        },
      });
      return { found: true as const, paid: false };
    }
    await db.payment.update({ where: { id: payment.id }, data: { status: "completed" } });
    const r = await markOrderPaid(order.id);
    return { found: true as const, paid: !r.refundRequired };
  }

  if (payment.status !== "completed") {
    await db.payment.update({ where: { id: payment.id }, data: { status } });
  }
  return { found: true as const, paid: false };
}

/** Interroge le prestataire (GeniusPay ou Fapshi) pour les paiements encore en attente d'une commande. */
export async function syncOrderPayment(orderId: string) {
  const pending = await db.payment.findMany({
    where: { orderId, status: { in: ["pending", "processing", "initiated", "created"] } },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  for (const p of pending) {
    try {
      if (p.provider === "fapshi") {
        const fp = await fapshiGetStatus(p.reference);
        await applyGatewayStatus(p.reference, fp.status, fp.amount, null, "fapshi");
      } else {
        const gp = await gpGetPayment(p.reference);
        await applyGatewayStatus(p.reference, gp.status, gp.amount);
      }
    } catch (e) {
      console.error(`[${p.provider}] vérification impossible`, p.reference, e);
    }
  }
}
