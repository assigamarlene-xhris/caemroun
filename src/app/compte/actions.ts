"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { go, str } from "@/lib/action-utils";
import { checkPin, closeCustomerSession, openCustomerSession, readCustomerToken, signCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";
import { mailConfigured } from "@/lib/mail";
import { notify } from "@/lib/notify";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN = /^\d{4}$/;
const CHECK_MAIL = "Regardez votre boîte mail (et les courriers indésirables) : nous vous avons envoyé un lien.";
const LOCKED = "Trop d'essais. Patientez 15 minutes ou choisissez un nouveau code avec « Code oublié ».";

function limit(page: string, email: string) {
  if (!rateLimit(`compte:${clientIp(headers())}`, 10, 10 * 60_000)) go(page, "err", "Trop de tentatives. Réessayez dans quelques minutes.");
  if (email && !rateLimit(`compte-mail:${email}`, 8, 60 * 60_000)) go(page, "err", "Trop de demandes pour cette adresse. Réessayez plus tard.");
}

function newPin(fd: FormData, page: string) {
  const pin = str(fd, "pin");
  if (!PIN.test(pin)) go(page, "err", "Le code doit contenir exactement 4 chiffres.");
  if (pin !== str(fd, "pin2")) go(page, "err", "Les deux codes ne sont pas identiques.");
  return pin;
}

async function sendResetLink(c: { id: string; email: string; name: string; pinHash: string }, subject: string, intro: string) {
  const token = await signCustomer(c.id, c.pinHash, "reset", "1h");
  await notify(c.email, subject, [`Bonjour ${c.name},`, intro, "Ce lien est valable une heure. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message."], {
    label: "Choisir un nouveau code",
    path: `/compte/nouveau-code?jeton=${token}`,
  });
}

export async function registerCustomerAction(fd: FormData) {
  const page = "/compte/inscription";
  const name = str(fd, "name").slice(0, 60);
  const email = str(fd, "email").toLowerCase();
  limit(page, email);
  if (name.length < 2 || !EMAIL.test(email)) go(page, "err", "Entrez votre nom et une adresse e-mail valide.");
  const pin = newPin(fd, page);
  if (!mailConfigured()) go(page, "err", "La création de compte est momentanément indisponible. Vous pouvez acheter sans compte.");

  const existing = await db.customer.findUnique({ where: { email } });
  if (existing?.verifiedAt) {
    await sendResetLink(existing, "Vous avez déjà un compte", "Un compte existe déjà avec cette adresse. Connectez-vous, ou choisissez un nouveau code ci-dessous.");
  } else {
    const pinHash = await bcrypt.hash(pin, 10);
    const c = await db.customer.upsert({ where: { email }, update: { name, pinHash, failedCount: 0, lockedUntil: null }, create: { email, name, pinHash } });
    const token = await signCustomer(c.id, c.pinHash, "confirm", "24h");
    await notify(email, "Confirmez votre compte", [`Bonjour ${name},`, "Touchez le bouton puis saisissez votre code à 4 chiffres pour activer votre compte. Ce lien est valable 24 heures."], {
      label: "Activer mon compte",
      path: `/compte/confirmer?jeton=${token}`,
    });
  }
  // même réponse dans les deux cas : on ne révèle pas qui a un compte
  go("/compte/connexion", "ok", CHECK_MAIL);
}

export async function confirmCustomerAction(fd: FormData) {
  const token = str(fd, "jeton");
  const page = `/compte/confirmer?jeton=${encodeURIComponent(token)}`;
  limit(page, "");
  const c = await readCustomerToken(token, "confirm");
  if (!c) go("/compte/inscription", "err", "Ce lien n'est plus valable. Recommencez l'inscription.");
  const result = await checkPin(c, str(fd, "pin"));
  if (result !== "ok") go(page, "err", result === "locked" ? LOCKED : "Code incorrect.");
  await db.customer.update({ where: { id: c.id }, data: { verifiedAt: new Date() } });
  await openCustomerSession(c.id, c.pinHash);
  go("/compte", "ok", "Votre compte est activé.");
}

export async function loginCustomerAction(fd: FormData) {
  const page = "/compte/connexion";
  const email = str(fd, "email").toLowerCase();
  limit(page, email);
  const c = EMAIL.test(email) ? await db.customer.findUnique({ where: { email } }) : null;
  const result = c ? await checkPin(c, str(fd, "pin")) : "wrong";
  if (result === "locked") go(page, "err", LOCKED);
  if (!c || result !== "ok") go(page, "err", "E-mail ou code incorrect.");
  if (!c.verifiedAt) go(page, "err", "Activez d'abord votre compte avec le lien reçu par e-mail.");
  await openCustomerSession(c.id, c.pinHash);
  redirect("/compte");
}

export async function forgotPinAction(fd: FormData) {
  const page = "/compte/oubli";
  const email = str(fd, "email").toLowerCase();
  limit(page, email);
  if (!mailConfigured()) go(page, "err", "L'envoi d'e-mails est momentanément indisponible.");
  const c = EMAIL.test(email) ? await db.customer.findUnique({ where: { email } }) : null;
  if (c) await sendResetLink(c, "Votre nouveau code", "Vous avez demandé à changer votre code.");
  go("/compte/connexion", "ok", CHECK_MAIL);
}

export async function resetPinAction(fd: FormData) {
  const token = str(fd, "jeton");
  const page = `/compte/nouveau-code?jeton=${encodeURIComponent(token)}`;
  limit(page, "");
  const c = await readCustomerToken(token, "reset");
  if (!c) go("/compte/oubli", "err", "Ce lien n'est plus valable. Demandez-en un nouveau.");
  const pinHash = await bcrypt.hash(newPin(fd, page), 10);
  await db.customer.update({ where: { id: c.id }, data: { pinHash, verifiedAt: c.verifiedAt ?? new Date(), failedCount: 0, lockedUntil: null } });
  await openCustomerSession(c.id, pinHash);
  go("/compte", "ok", "Votre nouveau code est enregistré.");
}

export async function logoutCustomerAction() {
  closeCustomerSession();
  redirect("/");
}
