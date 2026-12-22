import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "./db";

const COOKIE = "tick237_client";
const MAX_TRIES = 10; // au-delà, il faut choisir un nouveau code par e-mail

// clé distincte de celle de l'admin : un jeton client ne peut ouvrir aucun autre espace
function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET manquant ou trop court (16 caractères minimum)");
  return new TextEncoder().encode(`client:${s}`);
}

type Use = "session" | "confirm" | "reset";

/** Le jeton porte une empreinte du code : changer de code invalide les anciens liens et sessions. */
export async function signCustomer(id: string, pinHash: string, use: Use, ttl: string) {
  return new SignJWT({ role: "customer", use, v: pinHash.slice(-12) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(id)
    .setIssuedAt()
    .setExpirationTime(ttl)
    .sign(secret());
}

export async function readCustomerToken(token: string, use: Use) {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.use !== use || !payload.sub) return null;
    const c = await db.customer.findUnique({ where: { id: String(payload.sub) } });
    return c && c.pinHash.slice(-12) === payload.v ? c : null;
  } catch {
    return null;
  }
}

export async function openCustomerSession(id: string, pinHash: string) {
  cookies().set(COOKIE, await signCustomer(id, pinHash, "session", "30d"), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function closeCustomerSession() {
  cookies().delete(COOKIE);
}

export const getCustomer = cache(async () => {
  const token = cookies().get(COOKIE)?.value;
  return token ? readCustomerToken(token, "session") : null;
});

/**
 * Vérifie un code à 4 chiffres. Il n'y a que 10 000 codes possibles : chaque essai est compté en base AVANT
 * la comparaison, avec une pause de 15 minutes tous les 5 échecs et un blocage définitif au 10e.
 */
export async function checkPin(c: { id: string; pinHash: string }, pin: string): Promise<"ok" | "wrong" | "locked"> {
  const counted = await db.customer.updateMany({
    where: { id: c.id, failedCount: { lt: MAX_TRIES }, OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }] },
    data: { failedCount: { increment: 1 } },
  });
  if (!counted.count) return "locked";
  if (await bcrypt.compare(pin, c.pinHash)) {
    await db.customer.update({ where: { id: c.id }, data: { failedCount: 0, lockedUntil: null } });
    return "ok";
  }
  const now = await db.customer.findUnique({ where: { id: c.id }, select: { failedCount: true } });
  if (now && now.failedCount % 5 === 0) {
    await db.customer.update({ where: { id: c.id }, data: { lockedUntil: new Date(Date.now() + 15 * 60_000) } });
  }
  return "wrong";
}
