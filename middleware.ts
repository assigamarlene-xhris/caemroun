import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

/**
 * 1) Domaine unique : les anciennes adresses (ex. pne-seven.vercel.app, www.) sont redirigées en 301 vers le domaine officiel.
 *    Google ne voit ainsi qu'un seul site, et un sitemap ne mélange plus deux domaines.
 *    Liste modifiable avec REDIRECT_HOSTS (séparée par des virgules). Les routes /api ne sont jamais redirigées
 *    (webhooks de paiement, cron).
 * 2) Protège toutes les pages /admin sauf la connexion.
 */
const LEGACY_HOSTS = (process.env.REDIRECT_HOSTS || "pne-seven.vercel.app,www.tikafrik.store")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

export async function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").toLowerCase().split(":")[0];
  if (LEGACY_HOSTS.includes(host)) {
    const target = (process.env.SITE_URL || "https://tikafrik.store").replace(/\/$/, "");
    return NextResponse.redirect(`${target}${req.nextUrl.pathname}${req.nextUrl.search}`, 301);
  }

  if (!req.nextUrl.pathname.startsWith("/admin") || req.nextUrl.pathname === "/admin/login") return NextResponse.next();

  const token = req.cookies.get("tikafrik_admin")?.value;
  const secret = process.env.AUTH_SECRET;
  if (token && secret) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
      if (!payload.role && payload.email) return NextResponse.next();
    } catch {
      /* session invalide ou expirée */
    }
  }
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/|api/).*)"] };
