"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checked, go, str } from "@/lib/action-utils";
import { db } from "@/lib/db";
import { deleteEvent, deleteTicketType, saveEvent, saveTicketType, type OpsCtx } from "@/lib/event-ops";
import { adminInbox, notify } from "@/lib/notify";
import { createOrgSession, destroyOrgSession, requireOrganizer } from "@/lib/organizer-auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { formatDateTime } from "@/lib/format";
import type { CheckinResult } from "@/app/admin/actions";

const DUMMY_HASH = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO5S6o6p5C1k6aS3p9m8g5kqV0m5pWk2K";

/* ───────────── inscription / connexion ───────────── */

const signupSchema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom").max(80),
  orgName: z.string().trim().min(2, "Indiquez le nom de votre organisation ou de votre événement").max(80),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide").max(120),
  phone: z.string().trim().min(8, "Numéro de téléphone invalide").max(25),
  password: z.string().min(8, "Le mot de passe doit faire au moins 8 caractères").max(100),
});

export async function signupOrganizerAction(formData: FormData) {
  const here = "/espace/inscription";
  if (!rateLimit(`org-signup:${clientIp(headers())}`, 5, 60 * 60_000)) go(here, "err", "Trop d'inscriptions depuis cette connexion. Réessayez plus tard.");
  const settings = await getSettings();
  if (settings.organizers_open !== "true") go(here, "err", "Les inscriptions organisateurs sont fermées pour le moment.");
  if (!checked(formData, "terms")) go(here, "err", "Vous devez accepter les conditions de vente et la commission.");

  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    orgName: formData.get("orgName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
  });
  if (!parsed.success) go(here, "err", parsed.error.issues[0]?.message ?? "Données invalides");
  const d = parsed.data;

  if (await db.organizer.findUnique({ where: { email: d.email } })) go(here, "err", "Un compte existe déjà avec cette adresse e-mail. Connectez-vous.");

  const auto = settings.organizers_auto_approve === "true";
  const organizer = await db.organizer.create({
    data: {
      name: d.name,
      orgName: d.orgName,
      email: d.email,
      phone: d.phone,
      passwordHash: await bcrypt.hash(d.password, 12),
      status: auto ? "ACTIVE" : "PENDING",
    },
  });

  await notify(adminInbox(), `Nouvel organisateur : ${d.orgName}`, [`${d.name} (${d.orgName}) vient de créer un compte organisateur.`, auto ? "Le compte est actif automatiquement." : "Le compte attend votre validation."], {
    label: "Voir les organisateurs",
    path: `/admin/organizers/${organizer.id}`,
  });
  await notify(d.email, "Votre compte organisateur Tick237", [
    `Bonjour ${d.name},`,
    auto ? "Votre compte est actif : vous pouvez créer votre premier événement." : "Nous avons bien reçu votre demande. Notre équipe valide votre compte rapidement ; vous recevrez un e-mail dès qu'il sera actif.",
  ], auto ? { label: "Ouvrir mon espace", path: "/espace" } : undefined);

  if (auto) {
    await createOrgSession(organizer.id);
    redirect("/espace?ok=" + encodeURIComponent("Bienvenue ! Créez votre premier événement."));
  }
  go("/espace/connexion", "ok", "Demande envoyée. Votre compte sera actif après validation par notre équipe : vous serez prévenu par e-mail.");
}

export async function loginOrganizerAction(formData: FormData) {
  if (!rateLimit(`org-login:${clientIp(headers())}`, 8, 10 * 60_000)) go("/espace/connexion", "err", "Trop de tentatives. Réessayez dans 10 minutes.");
  const email = str(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const o = email ? await db.organizer.findUnique({ where: { email } }) : null;
  const valid = await bcrypt.compare(password, o?.passwordHash ?? DUMMY_HASH);
  if (!o || !valid) go("/espace/connexion", "err", "E-mail ou mot de passe incorrect.");
  if (o.status === "PENDING") go("/espace/connexion", "err", "Votre compte est en cours de validation par notre équipe.");
  if (o.status === "SUSPENDED") go("/espace/connexion", "err", "Ce compte est suspendu. Contactez-nous.");
  await createOrgSession(o.id);
  redirect("/espace");
}

export async function logoutOrganizerAction() {
  destroyOrgSession();
  redirect("/espace/connexion");
}

/* ───────────── événements et tickets (limités aux siens) ───────────── */

async function ctx(): Promise<OpsCtx> {
  const o = await requireOrganizer();
  const settings = await getSettings();
  return { base: "/espace/events", organizer: { id: o.id, orgName: o.orgName, reviewRequired: settings.organizers_review_events === "true" } };
}

export async function saveOrgEventAction(formData: FormData) {
  await saveEvent(formData, await ctx());
}
export async function deleteOrgEventAction(formData: FormData) {
  await deleteEvent(formData, await ctx());
}
export async function saveOrgTicketAction(formData: FormData) {
  await saveTicketType(formData, await ctx());
}
export async function deleteOrgTicketAction(formData: FormData) {
  await deleteTicketType(formData, await ctx());
}

/* ───────────── profil et coordonnées de reversement ───────────── */

export async function saveOrgProfileAction(formData: FormData) {
  const o = await requireOrganizer();
  const here = "/espace/profile";
  const name = str(formData, "name");
  const orgName = str(formData, "orgName");
  const phone = str(formData, "phone");
  if (name.length < 2 || orgName.length < 2 || phone.length < 8) go(here, "err", "Nom, organisation et téléphone sont obligatoires.");
  const payoutMethod = str(formData, "payoutMethod");
  await db.organizer.update({
    where: { id: o.id },
    data: {
      name,
      orgName,
      phone,
      payoutMethod: ["MTN Mobile Money", "Orange Money", "Autre"].includes(payoutMethod) ? payoutMethod : null,
      payoutNumber: str(formData, "payoutNumber").slice(0, 40) || null,
    },
  });
  // le nom affiché sur les événements suit le nom de l'organisation
  if (orgName !== o.orgName) await db.event.updateMany({ where: { organizerId: o.id }, data: { organizerName: orgName } });
  go(here, "ok", "Profil enregistré.");
}

export async function changeOrgPasswordAction(formData: FormData) {
  const o = await requireOrganizer();
  const here = "/espace/profile";
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  if (!(await bcrypt.compare(current, o.passwordHash))) go(here, "err", "Mot de passe actuel incorrect.");
  if (next.length < 8) go(here, "err", "Le nouveau mot de passe doit faire au moins 8 caractères.");
  await db.organizer.update({ where: { id: o.id }, data: { passwordHash: await bcrypt.hash(next, 12) } });
  go(here, "ok", "Mot de passe modifié.");
}

/* ───────────── contrôle d'entrée (uniquement les tickets de ses événements) ───────────── */

export async function orgCheckInAction(codeRaw: string): Promise<CheckinResult> {
  const o = await requireOrganizer();
  const code = codeRaw.trim().toUpperCase();
  if (!code) return { ok: false, message: "Saisissez ou scannez un code" };

  const t = await db.ticket.findUnique({ where: { code }, include: { ticketType: true, order: { include: { event: true } } } });
  // un ticket d'un autre organisateur est traité comme inconnu : on ne révèle rien
  if (!t || t.order.event.organizerId !== o.id) return { ok: false, message: "Ticket inconnu" };

  const info = { code: t.code, type: t.ticketType.name, event: t.order.event.title, holder: t.order.customerName };
  if (t.usedAt) return { ok: false, message: "Ticket DÉJÀ UTILISÉ", ticket: { ...info, usedAt: formatDateTime(t.usedAt) } };
  const res = await db.ticket.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: new Date() } });
  if (res.count === 0) return { ok: false, message: "Ticket DÉJÀ UTILISÉ", ticket: info };
  return { ok: true, message: "Ticket valide : entrée autorisée", ticket: info };
}
