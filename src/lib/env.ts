export const APP_URL = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
/**
 * Adresse publique du site pour tout ce que Google ou un client voit : sitemap, canonical, partage, e-mails.
 * Volontairement indépendante de APP_URL (utilisée pour les retours de paiement) : ainsi un ancien domaine
 * *.vercel.app resté dans APP_URL ne se retrouve plus dans le sitemap. Surchargeable avec SITE_URL.
 */
export const SITE_URL = (process.env.SITE_URL || "https://tikafrik.store").replace(/\/$/, "");
export const SITE_NAME = "Tick237";
export const RESERVATION_MINUTES = Number(process.env.RESERVATION_MINUTES || 20);
export const PAYMENT_GRACE_MINUTES = Number(process.env.PAYMENT_GRACE_MINUTES || 30);
// Montant minimum accepté par GeniusPay (F CFA)
export const MIN_PAYMENT = 200;
