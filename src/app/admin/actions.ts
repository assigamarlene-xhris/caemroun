"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, destroySession, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime, fromLocalInput, slugify } from "@/lib/format";
import { cancelPendingOrder, markOrderPaid, syncOrderPayment } from "@/lib/orders";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { BADGE_COLORS } from "@/lib/badges";
import { isTagKey } from "@/lib/tags";
import { fapshiConfigured, saveSettings } from "@/lib/settings";
import { mailConfigured, sendMail } from "@/lib/mail";
import { SITE_NAME } from "@/lib/env";
import { previewTicketEmail, sendOrderTicketsEmail } from "@/lib/ticket-email";
import { organizerBalance } from "@/lib/commission";
import { deleteEventCompletely, deleteOrderCompletely } from "@/lib/purge";
import { notify } from "@/lib/notify";
import { SEO_DESC_MAX } from "@/lib/seo";
import { deleteTicketType, saveEvent, saveTicketType } from "@/lib/event-ops";

/* ───────────── utilitaires ───────────── */

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const checked = (fd: FormData, key: string) => fd.get(key) === "on";
const ids = (fd: FormData, key: string) => fd.getAll(key).map(String).filter(Boolean);

function go(path: string, kind: "ok" | "err", msg: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`);
}

const DUMMY_HASH = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO5S6o6p5C1k6aS3p9m8g5kqV0m5pWk2K";

/* ───────────── connexion ───────────── */

export async function loginAction(formData: FormData) {
  if (!rateLimit(`login:${clientIp(headers())}`, 8, 10 * 60_000)) {
    go("/admin/login", "err", "Trop de tentatives. Réessayez dans 10 minutes.");
  }
  const email = str(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const admin = email ? await db.admin.findUnique({ where: { email } }) : null;
  const valid = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !valid) go("/admin/login", "err", "E-mail ou mot de passe incorrect.");
  await createSession(admin.id, admin.email);
  redirect("/admin");
}

export async function logoutAction() {
  destroySession();
  redirect("/admin/login");
}

/* ───────────── statistiques ───────────── */

/** Remet à zéro les statistiques du tableau de bord. Aucune commande ni aucun ticket n'est supprimé. */
export async function resetStatsAction() {
  await requireAdmin();
  await saveSettings({ stats_reset_at: new Date().toISOString() });
  go("/admin", "ok", "Statistiques remises à zéro. Vos commandes et vos tickets sont conservés.");
}

/** Recompte toutes les ventes, y compris celles d'avant la remise à zéro. */
export async function restoreStatsAction() {
  await requireAdmin();
  await saveSettings({ stats_reset_at: "" });
  go("/admin", "ok", "Statistiques complètes réaffichées.");
}

/* ───────────── événements ───────────── */

const ADMIN_CTX = { base: "/admin/events" };


export async function saveEventAction(formData: FormData) {
  await requireAdmin();
  await saveEvent(formData, ADMIN_CTX);
}

/** Supprime l'événement ET tout ce qui en dépend (commandes, tickets, paiements, statistiques). Irréversible. */
export async function deleteEventAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const here = `/admin/events/${id}`;
  if (str(formData, "confirm").toUpperCase() !== "SUPPRIMER") go(here, "err", "Pour confirmer, saisissez le mot SUPPRIMER.");
  const r = await deleteEventCompletely(id);
  if (!r) go("/admin/events", "err", "Événement introuvable.");
  go("/admin/events", "ok", `« ${r.title} » supprimé définitivement avec ${r.orders} commande${r.orders > 1 ? "s" : ""} et toutes ses statistiques.`);
}

/** Supprime une transaction (commande) et tout ce qui s'y rattache. Irréversible. */
export async function deleteOrderAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const here = `/admin/orders/${id}`;
  const order = await db.order.findUnique({ where: { id }, select: { ref: true } });
  if (!order) go("/admin/orders", "err", "Commande introuvable.");
  if (str(formData, "confirm").toUpperCase() !== order.ref.toUpperCase()) go(here, "err", "Pour confirmer, saisissez exactement la référence de la commande.");
  await deleteOrderCompletely(id);
  go("/admin/orders", "ok", `Commande ${order.ref} supprimée définitivement, avec ses tickets et ses paiements.`);
}

export async function duplicateEventAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const source = await db.event.findUnique({
    where: { id },
    include: { ticketTypes: { include: { badges: { select: { id: true } } } }, badges: { select: { id: true } } },
  });
  if (!source) go("/admin/events", "err", "Événement introuvable.");

  const baseSlug = `${source.slug}-copie`;
  let slug = baseSlug;
  let suffix = 2;
  while (await db.event.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const copy = await db.event.create({
    data: {
      title: `${source.title} (copie)`,
      slug,
      startsAt: source.startsAt,
      venue: source.venue,
      mapUrl: source.mapUrl,
      artists: source.artists,
      city: source.city,
      organizerName: source.organizerName,
      description: source.description,
      conditions: source.conditions,
      posterUrl: source.posterUrl,
      seoTitle: source.seoTitle,
      seoDescription: source.seoDescription,
      badges: { connect: source.badges },
      published: false,
    },
  });

  for (const ticket of source.ticketTypes) {
    await db.ticketType.create({
      data: {
        eventId: copy.id,
        name: ticket.name,
        price: ticket.price,
        quantity: ticket.quantity,
        sold: 0,
        reserved: 0,
        details: ticket.details,
        maxPerOrder: ticket.maxPerOrder,
        position: ticket.position,
        active: ticket.active,
        soldOutOverride: false,
        salesStart: ticket.salesStart,
        salesEnd: ticket.salesEnd,
        tag: ticket.tag,
        color: ticket.color,
        autoTags: ticket.autoTags,
        badges: { connect: ticket.badges },
      },
    });
  }

  go(`/admin/events/${copy.id}`, "ok", "Événement dupliqué. Modifiez sa date, puis publiez-le.");
}

/* ───────────── types de tickets ───────────── */


export async function saveTicketTypeAction(formData: FormData) {
  await requireAdmin();
  await saveTicketType(formData, ADMIN_CTX);
}

export async function deleteTicketTypeAction(formData: FormData) {
  await requireAdmin();
  await deleteTicketType(formData, ADMIN_CTX);
}

/* ───────────── coupons ───────────── */

export async function saveCouponAction(formData: FormData) {
  await requireAdmin();
  const code = str(formData, "code").toUpperCase();
  const type = str(formData, "type") === "FIXED" ? "FIXED" : "PERCENT";
  const value = Number(str(formData, "value"));
  const maxUsesRaw = str(formData, "maxUses");
  const maxUses = maxUsesRaw ? Number(maxUsesRaw) : null;

  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) go("/admin/coupons", "err", "Code : 3 à 30 caractères (lettres, chiffres, - ou _).");
  if (!Number.isInteger(value) || value < 1 || (type === "PERCENT" && value > 100)) {
    go("/admin/coupons", "err", type === "PERCENT" ? "Le pourcentage doit être entre 1 et 100." : "Le montant doit être supérieur à 0.");
  }
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) go("/admin/coupons", "err", "Limite d'utilisations invalide.");

  try {
    await db.coupon.create({
      data: {
        code,
        type,
        value,
        maxUses,
        expiresAt: fromLocalInput(str(formData, "expiresAt")),
        eventId: str(formData, "eventId") || null,
        active: true,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") go("/admin/coupons", "err", "Ce code existe déjà.");
    throw e;
  }
  go("/admin/coupons", "ok", `Coupon ${code} créé.`);
}

export async function toggleCouponAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const c = await db.coupon.findUnique({ where: { id } });
  if (c) await db.coupon.update({ where: { id }, data: { active: !c.active } });
  redirect("/admin/coupons");
}

export async function deleteCouponAction(formData: FormData) {
  await requireAdmin();
  await db.coupon.delete({ where: { id: str(formData, "id") } });
  go("/admin/coupons", "ok", "Coupon supprimé.");
}

/* ───────────── commandes ───────────── */

export async function recheckPaymentAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  await syncOrderPayment(id);
  go(`/admin/orders/${id}`, "ok", "Paiement vérifié auprès du prestataire de paiement.");
}

export async function markPaidAction(formData: FormData) {
  const session = await requireAdmin();
  const id = str(formData, "id");
  const here = `/admin/orders/${id}`;
  const reference = str(formData, "reference").slice(0, 100);
  // le formulaire de confirmation manuelle propose la case ; sans elle (ancien bouton), on envoie l'e-mail
  const sendEmail = formData.has("emailChoice") ? checked(formData, "sendEmail") : true;

  const r = await markOrderPaid(id, {
    note: `Confirmée manuellement par ${session.email} le ${formatDateTime(new Date())}${reference ? ` (référence : ${reference})` : ""}.`,
    noEmail: !sendEmail,
  });
  if (r.refundRequired) go(here, "err", "Plus assez de places : la commande est passée en « À rembourser ».");

  const o = await db.order.findUnique({ where: { id }, select: { emailSentAt: true, customerEmail: true } });
  if (!sendEmail) go(here, "ok", "Commande confirmée, tickets générés. L'e-mail n'a pas été envoyé (vous pouvez l'envoyer plus bas).");
  if (o?.emailSentAt) go(here, "ok", `Commande confirmée, tickets générés et e-mail envoyé à ${o.customerEmail}.`);
  go(here, "ok", "Commande confirmée, tickets générés. L'e-mail n'a pas pu partir (adresse absente ou envoi non configuré) : voir « E-mails » ou renvoyez-le plus bas.");
}

export async function cancelOrderAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  await cancelPendingOrder(id);
  go(`/admin/orders/${id}`, "ok", "Commande annulée, places remises en vente.");
}

/* ───────────── contrôle d'entrée ───────────── */

export type CheckinResult = {
  ok: boolean;
  message: string;
  ticket?: { code: string; type: string; event: string; holder: string | null; usedAt?: string };
};

export async function checkInAction(codeRaw: string): Promise<CheckinResult> {
  await requireAdmin();
  const code = codeRaw.trim().toUpperCase();
  if (!code) return { ok: false, message: "Saisissez ou scannez un code" };

  const t = await db.ticket.findUnique({
    where: { code },
    include: { ticketType: true, order: { include: { event: true } } },
  });
  if (!t) return { ok: false, message: "Ticket inconnu" };

  const info = { code: t.code, type: t.ticketType.name, event: t.order.event.title, holder: t.order.customerName };
  if (t.usedAt) return { ok: false, message: "Ticket DÉJÀ UTILISÉ", ticket: { ...info, usedAt: formatDateTime(t.usedAt) } };

  const res = await db.ticket.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: new Date() } });
  if (res.count === 0) return { ok: false, message: "Ticket DÉJÀ UTILISÉ", ticket: info };
  return { ok: true, message: "Ticket valide : entrée autorisée", ticket: info };
}

/* ───────────── badges ───────────── */

export async function saveBadgeAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const label = str(formData, "label");
  const color = str(formData, "color");
  const position = Number(str(formData, "position") || 0);
  if (!label || label.length > 30) go("/admin/badges", "err", "Le texte du badge est obligatoire (30 caractères maximum).");
  if (!(color in BADGE_COLORS)) go("/admin/badges", "err", "Couleur invalide.");
  const data = { label, color, position: Number.isInteger(position) && position >= 0 ? position : 0, active: id ? checked(formData, "active") : true };
  if (id) await db.badge.update({ where: { id }, data });
  else await db.badge.create({ data });
  go("/admin/badges", "ok", id ? `Badge « ${label} » enregistré.` : `Badge « ${label} » créé. Vous pouvez l'attribuer à un événement ou à un ticket.`);
}

export async function deleteBadgeAction(formData: FormData) {
  await requireAdmin();
  await db.badge.delete({ where: { id: str(formData, "id") } });
  go("/admin/badges", "ok", "Badge supprimé (retiré de tous les événements et tickets).");
}

/* ───────────── paramètres ───────────── */

export async function savePaymentSettingsAction(formData: FormData) {
  await requireAdmin();
  const here = "/admin/settings/payments";
  const geniuspay = checked(formData, "geniuspay_enabled");
  const fapshi = checked(formData, "fapshi_enabled");
  const mode = str(formData, "fapshi_mode") === "live" ? "live" : "sandbox";

  if (fapshi && !fapshiConfigured()) {
    go(here, "err", "Fapshi ne peut pas être activé : ajoutez FAPSHI_API_USER et FAPSHI_API_KEY dans les variables d'environnement, puis redéployez.");
  }
  await saveSettings({
    geniuspay_enabled: geniuspay ? "true" : "false",
    fapshi_enabled: fapshi ? "true" : "false",
    fapshi_mode: mode,
  });
  if (!geniuspay && !fapshi) go(here, "ok", "Réglages enregistrés. Attention : aucun moyen de paiement n'est actif, les clients ne peuvent plus payer.");
  go(here, "ok", "Réglages de paiement enregistrés.");
}

export async function saveSeoSettingsAction(formData: FormData) {
  await requireAdmin();
  const description = str(formData, "site_description").slice(0, SEO_DESC_MAX * 2);
  if (description.length < 50) go("/admin/settings/seo", "err", "La description du site doit faire au moins 50 caractères.");
  await saveSettings({
    site_description: description,
    site_keywords: str(formData, "site_keywords").slice(0, 300),
    site_og_image: str(formData, "site_og_image").slice(0, 500),
    google_verification: str(formData, "google_verification").slice(0, 200),
  });
  go("/admin/settings/seo", "ok", "Réglages SEO enregistrés.");
}

/* ───────────── e-mails ───────────── */

export async function resendTicketsEmailAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  try {
    await sendOrderTicketsEmail(id, { force: true });
  } catch (e) {
    console.error("[mail] renvoi impossible", e);
    go(`/admin/orders/${id}`, "err", e instanceof Error ? `E-mail non envoyé : ${e.message}` : "E-mail non envoyé.");
  }
  go(`/admin/orders/${id}`, "ok", "E-mail des tickets envoyé au client.");
}

export async function sendTestEmailAction(formData: FormData) {
  await requireAdmin();
  const here = "/admin/settings/email";
  const to = str(formData, "to");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) go(here, "err", "Adresse e-mail invalide.");
  if (!mailConfigured()) go(here, "err", "Variables SMTP_HOST, SMTP_USER et SMTP_PASS manquantes.");
  try {
    await sendMail({
      to,
      subject: `Test d'envoi — ${SITE_NAME}`,
      text: `Cet e-mail confirme que l'envoi depuis ${SITE_NAME} fonctionne.`,
      html: `<p style="font-family:Arial,sans-serif;font-size:15px">Cet e-mail confirme que l'envoi depuis <strong>${SITE_NAME}</strong> fonctionne ✓</p>`,
    });
  } catch (e) {
    console.error("[mail] test impossible", e);
    go(here, "err", `Échec de l'envoi : ${e instanceof Error ? e.message : "erreur inconnue"}`);
  }
  go(here, "ok", `E-mail de test envoyé à ${to}.`);
}

/* ───────────── organisateurs ───────────── */

export async function setOrganizerStatusAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const status = str(formData, "status");
  const here = `/admin/organizers/${id}`;
  if (!["ACTIVE", "SUSPENDED"].includes(status)) go(here, "err", "Statut invalide.");
  const o = await db.organizer.findUnique({ where: { id } });
  if (!o) go("/admin/organizers", "err", "Organisateur introuvable.");

  await db.organizer.update({ where: { id }, data: { status: status as "ACTIVE" | "SUSPENDED" } });
  if (status === "SUSPENDED") {
    // un compte suspendu disparaît du site tout de suite
    await db.event.updateMany({ where: { organizerId: id }, data: { published: false } });
    go(here, "ok", "Compte suspendu : ses événements ne sont plus publiés.");
  }
  if (o.status === "PENDING") {
    await notify(o.email, "Votre compte organisateur est actif", [`Bonjour ${o.name},`, "Votre compte organisateur TikAfrik est validé : vous pouvez créer votre événement et commencer à vendre."], {
      label: "Ouvrir mon espace",
      path: "/espace/connexion",
    });
  }
  go(here, "ok", "Compte activé.");
}

export async function saveOrganizerTermsAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const raw = str(formData, "commissionRate");
  const rate = raw === "" ? null : Number(raw);
  if (rate !== null && (!Number.isInteger(rate) || rate < 0 || rate > 100)) go(`/admin/organizers/${id}`, "err", "La commission doit être un entier entre 0 et 100.");
  await db.organizer.update({ where: { id }, data: { commissionRate: rate, note: str(formData, "note").slice(0, 1000) || null } });
  go(`/admin/organizers/${id}`, "ok", "Conditions enregistrées. Elles s'appliquent aux prochaines ventes ; les ventes passées gardent leur taux.");
}

export async function recordPayoutAction(formData: FormData) {
  await requireAdmin();
  const organizerId = str(formData, "organizerId");
  const here = `/admin/organizers/${organizerId}`;
  const amount = Number(str(formData, "amount"));
  if (!Number.isInteger(amount) || amount <= 0) go(here, "err", "Montant invalide.");
  const o = await db.organizer.findUnique({ where: { id: organizerId } });
  if (!o) go("/admin/organizers", "err", "Organisateur introuvable.");
  const { balance } = await organizerBalance(organizerId);
  if (amount > balance) go(here, "err", `Ce montant dépasse le solde à reverser (${balance.toLocaleString("fr-FR")} F CFA).`);

  await db.payout.create({
    data: {
      organizerId,
      amount,
      method: str(formData, "method").slice(0, 60) || null,
      reference: str(formData, "reference").slice(0, 100) || null,
      note: str(formData, "note").slice(0, 300) || null,
    },
  });
  await notify(o.email, "Reversement effectué", [`Bonjour ${o.name},`, `Nous venons de vous reverser ${amount.toLocaleString("fr-FR")} F CFA${o.payoutNumber ? ` sur ${o.payoutMethod ?? "votre compte"} (${o.payoutNumber})` : ""}.`], {
    label: "Voir mes reversements",
    path: "/espace/payouts",
  });
  go(here, "ok", "Reversement enregistré.");
}

export async function deletePayoutAction(formData: FormData) {
  await requireAdmin();
  const p = await db.payout.findUnique({ where: { id: str(formData, "id") } });
  if (!p) go("/admin/organizers", "err", "Reversement introuvable.");
  await db.payout.delete({ where: { id: p.id } });
  go(`/admin/organizers/${p.organizerId}`, "ok", "Reversement supprimé (correction d'une erreur de saisie).");
}

export async function saveOrganizerSettingsAction(formData: FormData) {
  await requireAdmin();
  const rate = Number(str(formData, "commission_default"));
  if (!Number.isInteger(rate) || rate < 0 || rate > 100) go("/admin/settings/organizers", "err", "La commission doit être un entier entre 0 et 100.");
  await saveSettings({
    commission_default: String(rate),
    organizers_open: checked(formData, "organizers_open") ? "true" : "false",
    organizers_auto_approve: checked(formData, "organizers_auto_approve") ? "true" : "false",
    organizers_review_events: checked(formData, "organizers_review_events") ? "true" : "false",
  });
  go("/admin/settings/organizers", "ok", "Réglages enregistrés.");
}

/* ───────────── validation des événements d'organisateurs ───────────── */

export async function approveEventAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const e = await db.event.findUnique({ where: { id }, include: { organizer: true } });
  if (!e) go("/admin/events", "err", "Événement introuvable.");
  await db.event.update({ where: { id }, data: { published: true, submittedAt: null, reviewNote: null } });
  if (e.organizer) {
    await notify(e.organizer.email, `Votre événement est publié : ${e.title}`, [`Bonjour ${e.organizer.name},`, `« ${e.title} » est validé et visible sur TikAfrik : les ventes peuvent commencer.`], {
      label: "Voir l'événement",
      path: `/events/${e.slug}`,
    });
  }
  go(`/admin/events/${id}`, "ok", "Événement validé et publié.");
}

export async function rejectEventAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const reason = str(formData, "reason").slice(0, 500);
  if (reason.length < 5) go(`/admin/events/${id}`, "err", "Expliquez brièvement le refus : l'organisateur le verra.");
  const e = await db.event.findUnique({ where: { id }, include: { organizer: true } });
  if (!e) go("/admin/events", "err", "Événement introuvable.");
  await db.event.update({ where: { id }, data: { published: false, submittedAt: null, reviewNote: reason } });
  if (e.organizer) {
    await notify(e.organizer.email, `Votre événement doit être modifié : ${e.title}`, [`Bonjour ${e.organizer.name},`, `« ${e.title} » n'a pas pu être publié : ${reason}`, "Corrigez-le puis soumettez-le à nouveau."], {
      label: "Modifier l'événement",
      path: `/espace/events/${id}`,
    });
  }
  go(`/admin/events/${id}`, "ok", "Événement refusé : l'organisateur a été prévenu.");
}

/** Envoie l'aperçu d'un e-mail (commande ou événement) à l'adresse saisie, pour le voir dans une vraie boîte mail. */
export async function sendPreviewEmailAction(formData: FormData) {
  await requireAdmin();
  const orderId = str(formData, "order");
  const eventId = str(formData, "event");
  const to = str(formData, "to");
  const back = `/admin/email-preview?${orderId ? `order=${encodeURIComponent(orderId)}` : `event=${encodeURIComponent(eventId)}`}`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) go(back, "err", "Adresse e-mail invalide.");
  if (!mailConfigured()) go(back, "err", "L'envoi d'e-mails n'est pas configuré (variables SMTP_*).");
  const p = await previewTicketEmail({ orderId: orderId || undefined, eventId: eventId || undefined });
  if (!p) go("/admin/email-preview", "err", "Événement ou commande introuvable.");
  try {
    await sendMail({ to, subject: p.subject, html: p.html, text: p.text, attachments: p.attachments });
  } catch (e) {
    console.error("[mail] aperçu non envoyé", e);
    go(back, "err", `Échec de l'envoi : ${e instanceof Error ? e.message : "erreur inconnue"}`);
  }
  go(back, "ok", `Aperçu envoyé à ${to} (les codes des billets sont des exemples).`);
}
