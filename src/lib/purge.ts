import { db } from "./db";

/**
 * Suppressions définitives (réservées à l'admin). Tout ce qui dépend de la commande disparaît avec elle
 * (tickets, lignes, paiements : suppression en cascade en base). Les compteurs de places et les coupons sont remis à jour,
 * comme si la commande n'avait jamais existé.
 */

export async function deleteOrderCompletely(orderId: string) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return null;

    // Remise en vente des places : réservées si la commande attend un paiement, vendues si elle est payée.
    // (Expirée, annulée ou « à rembourser » : aucune place n'est retenue, rien à remettre.)
    if (order.status === "PENDING") {
      for (const it of order.items) {
        await tx.$executeRaw`UPDATE "TicketType" SET "reserved" = GREATEST("reserved" - ${it.quantity}::int, 0) WHERE "id" = ${it.ticketTypeId}`;
      }
    } else if (order.status === "PAID") {
      for (const it of order.items) {
        await tx.$executeRaw`UPDATE "TicketType" SET "sold" = GREATEST("sold" - ${it.quantity}::int, 0) WHERE "id" = ${it.ticketTypeId}`;
      }
      // le coupon n'est compté qu'à la confirmation du paiement
      if (order.couponId) {
        await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = GREATEST("usedCount" - 1, 0) WHERE "id" = ${order.couponId}`;
      }
    }

    await tx.order.delete({ where: { id: orderId } });
    return { ref: order.ref, eventId: order.eventId, status: order.status, total: order.total };
  });
}

export async function deleteEventCompletely(eventId: string) {
  return db.$transaction(
    async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, posterUrl: true } });
      if (!event) return null;

      // les commandes d'abord (une commande bloque la suppression de son événement) ; leurs tickets, lignes et paiements partent avec
      const orders = await tx.order.deleteMany({ where: { eventId } });
      // codes promo réservés à cet événement : sans lui ils n'ont plus de sens (sinon ils deviendraient valables partout)
      const coupons = await tx.coupon.deleteMany({ where: { eventId } });
      // types de tickets et badges partent avec l'événement
      await tx.event.delete({ where: { id: eventId } });

      // affiche envoyée depuis l'admin et plus utilisée nulle part
      if (event.posterUrl?.startsWith("/api/media/")) {
        const stillUsed = await tx.event.count({ where: { posterUrl: event.posterUrl } });
        if (!stillUsed) await tx.media.deleteMany({ where: { id: event.posterUrl.split("/").pop() ?? "" } });
      }
      return { title: event.title, orders: orders.count, coupons: coupons.count };
    },
    { timeout: 30_000 },
  );
}

/**
 * Efface toutes les ventes du site : commandes (avec leurs tickets, lignes et paiements) et reversements,
 * puis remet à zéro les compteurs de places et de codes promo. Les événements et les comptes sont conservés.
 */
export async function deleteAllSales() {
  return db.$transaction(
    async (tx) => {
      const orders = await tx.order.deleteMany({});
      // sans les ventes, les reversements laisseraient des soldes d'organisateurs négatifs
      await tx.payout.deleteMany({});
      await tx.ticketType.updateMany({ data: { sold: 0, reserved: 0 } });
      await tx.coupon.updateMany({ data: { usedCount: 0 } });
      return { orders: orders.count };
    },
    { timeout: 30_000 },
  );
}
