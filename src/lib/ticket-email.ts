import QRCode from "qrcode";
import { db } from "./db";
import { SITE_NAME, SITE_URL } from "./env";
import { fcfa, formatEventDate } from "./format";
import { mailConfigured, sendMail } from "./mail";
import { mapsLink } from "./maps";

const CONTACT = process.env.CONTACT_EMAIL || "contact@tikafrik.store";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Envoie au client l'e-mail de confirmation avec ses tickets (numéro, identifiant unique, QR code).
 * Ne fait rien si la commande n'est pas payée, sans e-mail, ou déjà envoyée (sauf `force`).
 * Ne lève jamais d'erreur pour l'appelant sauf si `force` : un souci d'e-mail ne doit pas bloquer une vente.
 */
export async function sendOrderTicketsEmail(orderId: string, opts: { force?: boolean } = {}) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { event: true, tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!order || order.status !== "PAID" || !order.customerEmail || order.tickets.length === 0) {
    if (opts.force) throw new Error("Commande non payée, sans e-mail ou sans ticket.");
    return { sent: false as const };
  }
  if (order.emailSentAt && !opts.force) return { sent: false as const };
  if (!mailConfigured()) {
    if (opts.force) throw new Error("L'envoi d'e-mails n'est pas configuré (variables SMTP_*).");
    return { sent: false as const };
  }

  const { event, tickets } = order;
  const link = `${SITE_URL}/orders/${order.token}`;
  const name = order.customerName?.trim() || "";
  const when = formatEventDate(event.startsAt);
  const total = tickets.length;
  const map = mapsLink(event.venue, event.city, event.mapUrl);

  const attachments = await Promise.all(
    tickets.map(async (t, i) => ({
      filename: `${t.code}.png`,
      content: await QRCode.toBuffer(t.code, { width: 260, margin: 1, errorCorrectionLevel: "M" }),
      cid: `qr${i}@tikafrik`,
      contentDisposition: "inline" as const,
    })),
  );

  const ticketBlocks = tickets
    .map(
      (t, i) => `
      <tr><td style="padding:0 32px 16px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E5E7EB;border-radius:12px">
          <tr>
            <td style="padding:16px" valign="top">
              <p style="margin:0;font-size:12px;color:#6B7280">Ticket ${i + 1} sur ${total}</p>
              <p style="margin:4px 0 0;font-size:17px;font-weight:700;color:#111827">${esc(t.ticketType.name)}</p>
              <p style="margin:12px 0 0;font-size:12px;color:#6B7280">Identifiant unique</p>
              <p style="margin:2px 0 0;font-family:Menlo,Consolas,monospace;font-size:16px;font-weight:700;letter-spacing:1px;color:#DC3330">${esc(t.code)}</p>
            </td>
            <td style="padding:16px" width="130" align="right" valign="middle">
              <img src="cid:qr${i}@tikafrik" width="110" height="110" alt="QR code du ticket ${esc(t.code)}" style="display:block;border:0">
            </td>
          </tr>
        </table>
      </td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="fr"><body style="margin:0;background:#F3F4F6;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F3F4F6"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border-radius:16px;overflow:hidden">
    <tr><td style="background:#DC3330;padding:22px 32px">
      <span style="font-size:22px;font-weight:800;color:#fff;letter-spacing:-.3px">${esc(SITE_NAME)}</span>
    </td></tr>
    <tr><td style="padding:28px 32px 8px">
      <p style="margin:0;font-size:13px;font-weight:600;color:#059669">✓ Paiement confirmé</p>
      <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;color:#111827">Vos tickets pour ${esc(event.title)}</h1>
      <p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:#374151">Bonjour${name ? ` ${esc(name)}` : ""},<br>merci pour votre achat. Voici ${total > 1 ? `vos ${total} tickets` : "votre ticket"} : présentez le QR code à l'entrée, sur votre téléphone ou imprimé.</p>
    </td></tr>
    <tr><td style="padding:16px 32px 20px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F9FAFB;border-radius:12px">
        <tr><td style="padding:16px;font-size:14px;line-height:1.7;color:#374151">
          <strong style="color:#111827">${esc(event.title)}</strong><br>
          ${esc(when)}<br>
          ${esc(event.venue)}, ${esc(event.city)}<br>
          <a href="${esc(map)}" style="color:#DC3330;font-weight:600;text-decoration:none">📍 Voir l'itinéraire sur Google Maps</a><br>
          <span style="color:#6B7280">Commande n° <strong style="color:#111827">${esc(order.ref)}</strong> · Total payé <strong style="color:#111827">${esc(fcfa(order.total))}</strong></span>
        </td></tr>
      </table>
    </td></tr>
    ${ticketBlocks}
    <tr><td align="center" style="padding:8px 32px 24px">
      <a href="${link}" style="display:inline-block;background:#DC3330;color:#fff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:999px">Voir mes tickets en ligne</a>
    </td></tr>
    <tr><td style="padding:0 32px 28px;font-size:13px;line-height:1.6;color:#6B7280">
      <strong style="color:#374151">À savoir</strong><br>
      • Chaque ticket n'est valable qu'une seule fois : ne partagez pas son QR code.<br>
      • Gardez cet e-mail ou le lien ci-dessus : vous y retrouverez vos tickets à tout moment.<br>
      • Une question ? Écrivez-nous à <a href="mailto:${esc(CONTACT)}" style="color:#DC3330">${esc(CONTACT)}</a> en indiquant le numéro de commande ${esc(order.ref)}.
    </td></tr>
    <tr><td style="background:#F9FAFB;padding:18px 32px;font-size:12px;line-height:1.6;color:#9CA3AF">
      ${esc(SITE_NAME)} · <a href="${SITE_URL}" style="color:#9CA3AF">${esc(SITE_URL.replace(/^https?:\/\//, ""))}</a> ·
      <a href="${SITE_URL}/confidentialite" style="color:#9CA3AF">Politique de confidentialité</a><br>
      Vous recevez cet e-mail car un achat de tickets a été effectué avec cette adresse.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    `${SITE_NAME} — Paiement confirmé`,
    ``,
    `Bonjour${name ? ` ${name}` : ""},`,
    `merci pour votre achat. Vos tickets pour ${event.title} :`,
    ``,
    `${when}`,
    `${event.venue}, ${event.city}`,
    `Itinéraire : ${map}`,
    `Commande n° ${order.ref} — Total payé : ${fcfa(order.total)}`,
    ``,
    ...tickets.map((t, i) => `Ticket ${i + 1}/${total} — ${t.ticketType.name}\n  Identifiant unique : ${t.code}`),
    ``,
    `Voir vos tickets (avec QR codes) : ${link}`,
    ``,
    `Chaque ticket n'est valable qu'une seule fois : ne partagez pas son QR code.`,
    `Une question ? Écrivez-nous à ${CONTACT} avec le numéro de commande ${order.ref}.`,
  ].join("\n");

  await sendMail({
    to: order.customerEmail,
    subject: `Vos tickets ${event.title} — commande ${order.ref}`,
    html,
    text,
    attachments,
  });
  await db.order.update({ where: { id: orderId }, data: { emailSentAt: new Date() } });
  return { sent: true as const };
}
