import { Prisma } from "@prisma/client";
import { z } from "zod";
import { isCategory } from "./categories";
import { checked, go, ids, str } from "./action-utils";
import { db } from "./db";
import { adminInbox, notify } from "./notify";
import { fromLocalInput, slugify } from "./format";
import { isValidMapUrl } from "./maps";
import { isTagKey } from "./tags";
import { isPassColor } from "./ticket-colors";

/**
 * Opérations communes aux événements et à leurs tickets, utilisées par l'admin ET par l'espace organisateur.
 * `ctx.organizer` est défini pour un organisateur : il ne peut alors toucher qu'à SES événements.
 */
export type OpsCtx = {
  base: string; // "/admin/events" ou "/espace/events"
  organizer?: { id: string; orgName: string; reviewRequired: boolean };
};

const ticketSchema = z.object({
  name: z.string().trim().min(1, "Le nom du ticket est obligatoire").max(60),
  price: z.coerce
    .number()
    .int()
    .min(0)
    .max(10_000_000)
    .refine((p) => p === 0 || p >= 200, "Le prix doit être 0 (gratuit) ou d'au moins 200 F CFA"),
  quantity: z.coerce.number().int().min(0, "Quantité invalide").max(1_000_000),
  maxPerOrder: z.coerce.number().int().min(1).max(100),
  position: z.coerce.number().int().min(0).max(999),
  details: z.string().max(2000),
});

/** Un organisateur n'accède qu'à ses événements : renvoie l'événement ou redirige. */
async function ownedEvent(ctx: OpsCtx, eventId: string, here: string) {
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event || (ctx.organizer && event.organizerId !== ctx.organizer.id)) go(ctx.base, "err", "Événement introuvable.");
  void here;
  return event;
}

export async function saveEvent(formData: FormData, ctx: OpsCtx) {
  const id = str(formData, "id");
  const here = id ? `${ctx.base}/${id}` : `${ctx.base}/new`;
  const existing = id ? await ownedEvent(ctx, id, here) : null;

  const title = str(formData, "title");
  const venue = str(formData, "venue");
  const city = str(formData, "city");
  const organizerName = ctx.organizer ? ctx.organizer.orgName : str(formData, "organizerName");
  const startsAt = fromLocalInput(str(formData, "startsAt"));
  const slug = slugify(str(formData, "slug") || title);
  if (!title || !venue || !city || !organizerName || !startsAt || !slug) {
    go(here, "err", "Titre, date, lieu, ville et organisateur sont obligatoires.");
  }

  // Affiche : fichier envoyé (stocké en base) ou lien
  let posterUrl: string | null = str(formData, "posterUrl") || null;
  const file = formData.get("poster");
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith("image/")) go(here, "err", "L'affiche doit être une image (JPG, PNG, WebP).");
    if (file.size > 3_000_000) go(here, "err", "L'affiche est trop lourde (3 Mo maximum).");
    const media = await db.media.create({ data: { mime: file.type, data: Buffer.from(await file.arrayBuffer()) } });
    posterUrl = `/api/media/${media.id}`;
  }

  const mapUrl = str(formData, "mapUrl");
  if (mapUrl && !isValidMapUrl(mapUrl)) {
    go(here, "err", "Le lien Google Maps n'est pas valide. Utilisez le bouton « Partager » de Google Maps (lien en https://maps.app.goo.gl/… ou https://www.google.com/maps/…).");
  }

  const wantsPublish = checked(formData, "published");
  // Publication : l'admin décide seul ; un organisateur soumet son événement si la validation est exigée
  let published = wantsPublish;
  let submittedAt: Date | null | undefined = undefined;
  let submitted = false;
  if (ctx.organizer?.reviewRequired) {
    if (existing?.published) published = wantsPublish; // déjà validé : il peut le dépublier
    else {
      published = false;
      submittedAt = wantsPublish ? (existing?.submittedAt ?? new Date()) : null;
      submitted = wantsPublish && !existing?.submittedAt;
    }
  } else if (!ctx.organizer && published) {
    submittedAt = null; // l'admin publie : plus rien à valider
  }

  const category = str(formData, "category");
  const data = {
    category: isCategory(category) ? category : "AUTRE",
    title,
    slug,
    startsAt: startsAt!,
    venue,
    city,
    mapUrl: mapUrl || null,
    artists: str(formData, "artists").slice(0, 120) || null,
    organizerName,
    description: String(formData.get("description") ?? "").trim(),
    conditions: String(formData.get("conditions") ?? "").trim(),
    published,
    ...(submittedAt !== undefined ? { submittedAt } : {}),
    posterUrl,
    seoTitle: str(formData, "seoTitle").slice(0, 120) || null,
    seoDescription: str(formData, "seoDescription").slice(0, 300) || null,
  };
  const badgeIds = ids(formData, "badgeIds");

  let savedId = id;
  try {
    if (id) {
      await db.event.update({
        where: { id },
        data: { ...data, ...(ctx.organizer ? {} : { badges: { set: badgeIds.map((b) => ({ id: b })) } }) },
      });
    } else {
      savedId = (
        await db.event.create({
          data: {
            ...data,
            ...(ctx.organizer ? { organizerId: ctx.organizer.id } : { badges: { connect: badgeIds.map((b) => ({ id: b })) } }),
          },
        })
      ).id;
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      go(here, "err", "Ce lien (slug) est déjà utilisé par un autre événement.");
    }
    throw e;
  }

  if (submitted) {
    await notify(adminInbox(), `Événement à valider : ${title}`, [`${organizerName} vient de soumettre l'événement « ${title} ».`, "Vérifiez-le puis publiez-le ou refusez-le depuis l'administration."], {
      label: "Ouvrir l'événement",
      path: `/admin/events/${savedId}`,
    });
  }
  const msg = submitted
    ? "Événement envoyé à l'équipe TikAfrik pour validation. Vous serez prévenu par e-mail."
    : id
      ? "Événement enregistré."
      : "Événement créé. Ajoutez maintenant les types de tickets.";
  go(`${ctx.base}/${savedId}`, "ok", msg);
}

export async function deleteEvent(formData: FormData, ctx: OpsCtx) {
  const id = str(formData, "id");
  await ownedEvent(ctx, id, ctx.base);
  const orders = await db.order.count({ where: { eventId: id } });
  if (orders > 0) go(`${ctx.base}/${id}`, "err", "Cet événement a des commandes : dépubliez-le plutôt que de le supprimer.");
  await db.event.delete({ where: { id } });
  go(ctx.base, "ok", "Événement supprimé.");
}

export async function saveTicketType(formData: FormData, ctx: OpsCtx) {
  const id = str(formData, "id");
  const eventId = str(formData, "eventId");
  const here = `${ctx.base}/${eventId}`;
  await ownedEvent(ctx, eventId, here);

  const parsed = ticketSchema.safeParse({
    name: formData.get("name"),
    price: formData.get("price"),
    quantity: formData.get("quantity"),
    maxPerOrder: formData.get("maxPerOrder") || 10,
    position: formData.get("position") || 0,
    details: String(formData.get("details") ?? "").trim(),
  });
  if (!parsed.success) go(here, "err", parsed.error.issues[0]?.message ?? "Données invalides");
  const d = parsed.data;

  const data = {
    ...d,
    active: checked(formData, "active"),
    soldOutOverride: checked(formData, "soldOutOverride"),
    salesStart: fromLocalInput(str(formData, "salesStart")),
    salesEnd: fromLocalInput(str(formData, "salesEnd")),
    tag: isTagKey(str(formData, "tag")) ? str(formData, "tag") : null,
    color: isPassColor(str(formData, "color")) ? str(formData, "color") : null,
    autoTags: checked(formData, "autoTags"),
  };
  const badgeIds = ids(formData, "badgeIds").map((b) => ({ id: b }));
  const badgeOps = (mode: "set" | "connect") => (ctx.organizer ? {} : { badges: { [mode]: badgeIds } });

  if (id) {
    const current = await db.ticketType.findUnique({ where: { id } });
    if (!current || current.eventId !== eventId) go(here, "err", "Ticket introuvable.");
    const taken = current.sold + current.reserved;
    if (d.quantity < taken) go(here, "err", `La quantité ne peut pas être inférieure à ${taken} (déjà vendus ou réservés).`);
    await db.ticketType.update({ where: { id }, data: { ...data, ...badgeOps("set") } });
    go(here, "ok", `« ${d.name} » enregistré.`);
  }
  await db.ticketType.create({ data: { ...data, eventId, ...badgeOps("connect") } });
  go(here, "ok", `« ${d.name} » ajouté.`);
}

export async function deleteTicketType(formData: FormData, ctx: OpsCtx) {
  const id = str(formData, "id");
  const eventId = str(formData, "eventId");
  await ownedEvent(ctx, eventId, ctx.base);
  const ticket = await db.ticketType.findUnique({ where: { id } });
  if (!ticket || ticket.eventId !== eventId) go(`${ctx.base}/${eventId}`, "err", "Ticket introuvable.");
  const used = await db.orderItem.count({ where: { ticketTypeId: id } });
  if (used > 0) go(`${ctx.base}/${eventId}`, "err", "Ce ticket a déjà été commandé : désactivez-le plutôt que de le supprimer.");
  await db.ticketType.delete({ where: { id } });
  go(`${ctx.base}/${eventId}`, "ok", "Type de ticket supprimé.");
}
