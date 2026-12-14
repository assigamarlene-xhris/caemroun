import QRCode from "qrcode";
import { db } from "./db";
import { SITE_NAME, SITE_URL } from "./env";
import { fcfa, formatLongDate, formatTime } from "./format";
import { mailConfigured, sendMail } from "./mail";
import { mapsLink } from "./maps";
import { posterDataUrl } from "./poster";
import { passPalette } from "./ticket-colors";

const CONTACT = process.env.CONTACT_EMAIL || "contact@tikafrik.store";
const PHONE = process.env.CONTACT_PHONE || "";
const SOCIALS: [string, string | undefined][] = [
  ["Instagram", process.env.SOCIAL_INSTAGRAM],
  ["Facebook", process.env.SOCIAL_FACEBOOK],
  ["TikTok", process.env.SOCIAL_TIKTOK],
  ["YouTube", process.env.SOCIAL_YOUTUBE],
  ["X", process.env.SOCIAL_X],
];

const BORDEAUX = "#3B0711";
const RED = "#DC3330";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export type MailTicket = { code: string; ticketTypeId: string; ticketType: { name: string; price: number; color: string | null } };
export type MailOrder = {
  ref: string;
  token: string;
  total: number;
  customerName: string | null;
  items: { ticketTypeId: string; unitPrice: number }[];
};
export type MailEvent = {
  title: string;
  artists: string | null;
  startsAt: Date;
  venue: string;
  city: string;
  mapUrl: string | null;
  posterUrl: string | null;
};

/**
 * Construit l'e-mail (HTML, texte, pièces jointes) sans rien envoyer : sert à l'envoi réel ET à l'aperçu de l'admin.
 * `sample` marque un aperçu (objet « [APERÇU] »).
 */
export async function buildTicketEmail(order: MailOrder, event: MailEvent, tickets: MailTicket[], sample = false) {
  const total = tickets.length;
  const link = `${SITE_URL}/orders/${order.token}`;
  const map = mapsLink(event.venue, event.city, event.mapUrl);
  const name = order.customerName?.trim() || "";
  const dateLong = formatLongDate(event.startsAt);
  const time = formatTime(event.startsAt);
  const place = `${event.venue}, ${event.city.split(",")[0].trim()}`;
  const artists = event.artists?.trim() || null;
  const plural = total > 1;

  // prix réellement payé par billet (ligne de commande), sinon prix actuel du pass
  const paid = new Map(order.items.map((i) => [i.ticketTypeId, i.unitPrice]));
  const priceOf = (t: (typeof tickets)[number]) => paid.get(t.ticketTypeId) ?? t.ticketType.price;

  // catégories achetées : « 2 × Standard · 1 × Prestige »
  const counts = new Map<string, number>();
  for (const t of tickets) counts.set(t.ticketType.name, (counts.get(t.ticketType.name) ?? 0) + 1);
  const categories = [...counts].map(([n, c]) => (c > 1 ? `${c} × ${n}` : n)).join(" · ");

  // ── image de la partie gauche du billet : une par catégorie (couleur, nom, prix), avec l'affiche réelle
  const poster = await posterDataUrl(event.posterUrl);
  const arts = new Map<string, Buffer | null>();
  const artKey = (t: (typeof tickets)[number]) => `${t.ticketTypeId}:${priceOf(t)}`;
  for (const t of tickets) {
    const key = artKey(t);
    if (arts.has(key)) continue;
    try {
      const { renderTicketArt } = await import("./ticket-art");
      arts.set(
        key,
        await renderTicketArt({
          title: cut(event.title, 80),
          artists: artists ? cut(artists, 70) : null,
          category: cut(t.ticketType.name, 22),
          price: fcfa(priceOf(t)),
          date: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Douala" }).format(event.startsAt).toUpperCase(),
          time: time.replace("h", "H"),
          poster,
          palette: passPalette(t.ticketType.name, t.ticketType.color),
        }),
      );
    } catch (e) {
      console.error("[mail] image du billet impossible, version texte utilisée", e);
      arts.set(key, null);
    }
  }
  const artCid = (t: (typeof tickets)[number]) => `art-${t.ticketTypeId}-${priceOf(t)}@tikafrik`;

  // ── un QR code par billet : il encode le code unique du ticket, lu par le scan existant
  const attachments: { filename: string; content: Buffer; cid: string; contentDisposition: "inline" }[] = [];
  for (const t of tickets) {
    const img = arts.get(artKey(t));
    if (img && !attachments.some((a) => a.cid === artCid(t))) {
      attachments.push({ filename: `billet-${t.ticketType.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`, content: img, cid: artCid(t), contentDisposition: "inline" });
    }
  }
  for (let i = 0; i < tickets.length; i++) {
    attachments.push({
      filename: `${tickets[i].code}.png`,
      content: await QRCode.toBuffer(tickets[i].code, { width: 360, margin: 1, errorCorrectionLevel: "M" }),
      cid: `qr${i}@tikafrik`,
      contentDisposition: "inline",
    });
  }

  const artCell = (t: (typeof tickets)[number]) => {
    const pal = passPalette(t.ticketType.name, t.ticketType.color);
    return arts.get(artKey(t))
      ? `<img src="cid:${artCid(t)}" width="350" alt="${esc(`${event.title} — ${t.ticketType.name} ${fcfa(priceOf(t))} — ${dateLong} ${time} — ${place}`)}" style="display:block;width:100%;height:auto;border:0">`
      : `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="${pal.bg}"><tr><td style="padding:18px 20px;font-family:Arial,Helvetica,sans-serif;color:${pal.fg}">
        <div style="font-size:12px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${pal.accent}">${esc(t.ticketType.name)}</div>
        <div style="margin-top:2px;font-size:24px;font-weight:700">${esc(fcfa(priceOf(t)))}</div>
        <div style="margin-top:14px;font-size:20px;line-height:1.15;font-weight:700">${esc(cut(event.title, 80))}</div>
        ${artists ? `<div style="margin-top:8px;font-size:13px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${pal.accent}">${esc(artists)}</div>` : ""}
        <div style="margin-top:12px;font-size:13px;font-weight:700">${esc(dateLong)} · ${esc(time)}</div>
        <div style="margin-top:3px;font-size:13px;opacity:.85">${esc(place)}</div>
      </td></tr></table>`;
  };

  const ticketBlocks = tickets
    .map((t, i) => {
      const code = esc(t.code);
      const pal = passPalette(t.ticketType.name, t.ticketType.color);
      return `
    <tr><td class="px" style="padding:0 28px 14px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden">
        <tr>
          <td class="tk-cell" width="62%" valign="top" bgcolor="${pal.bg}" style="background:${pal.bg};padding:0">${artCell(t)}</td>
          <td class="tk-cell tk-stub" width="38%" valign="middle" align="center" bgcolor="#FFFFFF" style="background:#FFFFFF;border-left:2px dashed #CBD5E1;padding:10px 8px;font-family:Arial,Helvetica,sans-serif">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
              <td class="s-qr" align="center" style="display:block;width:100%;padding:0;text-align:center"><img class="tk-qr" src="cid:qr${i}@tikafrik" width="112" height="112" alt="QR code du ticket ${code}" style="display:block;margin:0 auto;border:0"></td>
              <td class="s-info" align="center" style="display:block;width:100%;padding:4px 0 0;text-align:center">
                <div style="font-size:10px;font-weight:700;letter-spacing:1px;color:#6B7280">TICKET N°${plural ? ` · ${i + 1}/${total}` : ""}</div>
                <div style="margin:1px 0 6px;font-family:Menlo,Consolas,'Courier New',monospace;font-size:13px;font-weight:700;color:${RED}">${code}</div>
                <div class="s-pill" style="display:block;margin:0 auto 5px;background:${pal.bg};color:${pal.fg};border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;text-transform:uppercase">${esc(t.ticketType.name)}</div>
                <div style="font-size:15px;font-weight:700;color:#111827">${esc(fcfa(priceOf(t)))}</div>
              </td>
            </tr></table>
          </td>
        </tr>
      </table>
    </td></tr>`;
    })
    .join("");

  const row = (label: string, value: string) =>
    `<td class="info-col" valign="top" style="padding:6px 0;font-family:Arial,Helvetica,sans-serif"><div style="font-size:11px;color:#6B7280">${label}</div><div style="margin-top:1px;font-size:14px;font-weight:700;color:#111827">${value}</div></td>`;

  const socials = SOCIALS.filter(([, url]) => !!url)
    .map(([n, url]) => `<a href="${esc(url!)}" style="color:#F1C9CD;text-decoration:none;font-weight:700">${n}</a>`)
    .join(' <span style="color:#7A3A44">&nbsp;·&nbsp;</span> ');

  const heading = plural ? "Vos tickets sont confirmés !" : "Votre ticket est confirmé !";
  const html = `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only">
<title>${esc(heading)}</title>
<style>
  body{margin:0;padding:0;-webkit-text-size-adjust:100%}
  img{-ms-interpolation-mode:bicubic}
  @media only screen and (max-width:520px){
    .wrap{padding:0!important}
    .px{padding-left:12px!important;padding-right:12px!important}
    .tk-cell{display:block!important;width:100%!important;box-sizing:border-box!important}
    .tk-stub{border-left:0!important;border-top:2px dashed #CBD5E1!important;padding:8px 10px!important}
    .s-qr{display:table-cell!important;width:128px!important;vertical-align:middle!important;text-align:center!important}
    .s-info{display:table-cell!important;width:auto!important;vertical-align:middle!important;text-align:left!important;padding:0 0 0 10px!important}
    .s-pill{display:inline-block!important;margin:0 0 5px!important}
    .tk-qr{width:116px!important;height:116px!important}
    .hd-ev{display:none!important}
    .h1{font-size:19px!important}
  }
</style></head>
<body style="margin:0;background:#F1F2F4">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(heading)} ${esc(event.title)} — ${esc(dateLong)}, ${esc(time)}.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#F1F2F4"><tr><td class="wrap" align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:22px;overflow:hidden;font-family:Arial,Helvetica,sans-serif">

  <!-- En-tête -->
  <tr><td class="px" bgcolor="${BORDEAUX}" style="background:${BORDEAUX};background-image:linear-gradient(135deg,#5C0B19 0%,#3B0711 55%,#1C0308 100%);padding:20px 28px 22px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
      <td class="hd-l" valign="middle" style="font-size:26px;font-weight:800;color:#FFFFFF;letter-spacing:-0.5px">Tik<span style="color:#FF4A47">Afrik</span></td>
      <td class="hd-r" valign="middle" align="right" style="color:#FFFFFF">
        <div style="font-size:13px;font-weight:800;letter-spacing:1.5px">BILLET NUMÉRIQUE</div>
        <div class="hd-ev" style="margin-top:2px;font-size:11px;letter-spacing:1px;color:#F1C9CD;text-transform:uppercase">${esc(cut(event.title, 42))}</div>
      </td>
    </tr></table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px"><tr>
      <td width="62" valign="middle"><div style="width:46px;height:46px;line-height:46px;border-radius:23px;background:#16A34A;color:#FFFFFF;font-size:26px;font-weight:700;text-align:center">&#10003;</div></td>
      <td valign="middle" style="color:#FFFFFF">
        <div class="h1" style="font-size:22px;line-height:1.2;font-weight:800">${esc(heading)}</div>
        <div style="margin-top:4px;font-size:13px;line-height:1.45;color:#F1C9CD">Merci pour votre achat. Voici ${plural ? "vos billets numériques" : "votre billet numérique"} pour ${esc(event.title)}.</div>
      </td>
    </tr></table>
  </td></tr>

  <!-- Message -->
  <tr><td class="px" style="padding:18px 28px 14px;color:#374151;font-size:14px;line-height:1.55">
    <div style="font-size:17px;font-weight:800;color:#111827">Bonjour${name ? ` ${esc(name)}` : ""},</div>
    <div style="margin-top:6px">Merci pour votre achat ! Votre commande a été confirmée avec succès. Retrouvez ci-dessous ${plural ? "vos billets électroniques" : "votre billet électronique"}. Présentez-${plural ? "les" : "le"} directement à l'entrée de l'événement${plural ? " : chaque billet a son propre QR code" : ""}.</div>
  </td></tr>

  <!-- Billets -->
  ${ticketBlocks}

  <!-- Informations -->
  <tr><td class="px" style="padding:4px 28px 6px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#F7F5FA" style="background:#F7F5FA;border-radius:16px"><tr><td style="padding:12px 16px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>${row("📅 Date", esc(dateLong))}${row("🕒 Heure", esc(time))}</tr>
        <tr><td colspan="2" style="padding:6px 0;font-family:Arial,Helvetica,sans-serif"><div style="font-size:11px;color:#6B7280">📍 Lieu</div><div style="margin-top:1px;font-size:14px;font-weight:700;color:#111827">${esc(event.venue)}, ${esc(event.city)}</div><a href="${esc(map)}" style="font-size:12px;font-weight:700;color:${RED};text-decoration:none">Voir l'itinéraire sur Google Maps →</a></td></tr>
        <tr>${row("🧾 Commande n°", esc(order.ref))}${row("💳 Montant payé", esc(fcfa(order.total)))}</tr>
        <tr><td colspan="2" style="padding:6px 0;font-family:Arial,Helvetica,sans-serif"><div style="font-size:11px;color:#6B7280">🎫 Catégorie${counts.size > 1 ? "s" : ""} du pass</div><div style="margin-top:1px;font-size:14px;font-weight:700;color:#111827">${esc(categories)}</div></td></tr>
      </table>
      <div style="margin:8px 0;border-top:1px solid #E5E1EC"></div>
      <div style="font-size:14px;font-weight:800;color:${RED}">ⓘ Informations importantes</div>
      <ul style="margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.6;color:#374151">
        <li>Présentez votre QR code à l'entrée (sur téléphone ou imprimé).</li>
        <li>Chaque billet ne peut être utilisé qu'une seule fois.</li>
        <li>Ne partagez pas votre QR code avec une autre personne.</li>
        <li>Toute duplication ou modification du billet est interdite.</li>
      </ul>
    </td></tr></table>
  </td></tr>

  <tr><td class="px" align="center" style="padding:16px 28px 22px">
    <a href="${link}" style="display:inline-block;background:${RED};color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:999px">Voir ${plural ? "mes billets" : "mon billet"} en ligne</a>
  </td></tr>

  <!-- Pied de page -->
  <tr><td class="px" bgcolor="${BORDEAUX}" align="center" style="background:${BORDEAUX};padding:20px 28px;color:#FFFFFF">
    <div style="font-size:17px;font-weight:800">Merci d'avoir choisi TikAfrik !</div>
    <div style="margin-top:3px;font-size:13px;color:#F1C9CD">Profitez pleinement de ${esc(cut(event.title, 60))} !</div>
    <div style="margin:10px 0 2px;font-size:22px;font-weight:800;letter-spacing:-0.5px">Tik<span style="color:#FF4A47">Afrik</span></div>
    <div style="font-size:13px;color:#F1C9CD"><a href="${SITE_URL}" style="color:#F1C9CD;text-decoration:none;font-weight:700">${esc(SITE_URL.replace(/^https?:\/\//, ""))}</a></div>
    <div style="margin-top:6px;font-size:12px;line-height:1.6;color:#F1C9CD">Service client : <a href="mailto:${esc(CONTACT)}" style="color:#FFFFFF;font-weight:700;text-decoration:none">${esc(CONTACT)}</a>${PHONE ? ` · <a href="tel:${esc(PHONE.replace(/\s/g, ""))}" style="color:#FFFFFF;font-weight:700;text-decoration:none">${esc(PHONE)}</a>` : ""}<br>Indiquez votre numéro de commande ${esc(order.ref)}.</div>
    ${socials ? `<div style="margin-top:12px;font-size:13px">${socials}</div>` : ""}
    <div style="margin-top:10px;font-size:10px;line-height:1.5;color:#B07780">Vous recevez cet e-mail car un achat de tickets a été effectué avec cette adresse.<br><a href="${SITE_URL}/confidentialite" style="color:#B07780">Politique de confidentialité</a></div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    `${SITE_NAME} — BILLET NUMÉRIQUE`,
    heading,
    ``,
    `Bonjour${name ? ` ${name}` : ""},`,
    `Merci pour votre achat ! Votre commande a été confirmée avec succès.`,
    ``,
    event.title,
    ...(artists ? [artists] : []),
    `${dateLong} · ${time}`,
    `${event.venue}, ${event.city}`,
    `Itinéraire : ${map}`,
    ``,
    `Commande n° ${order.ref} — Montant payé : ${fcfa(order.total)}`,
    `Catégorie(s) : ${categories}`,
    ``,
    ...tickets.map((t, i) => `Billet ${i + 1}/${total} — ${t.ticketType.name} — ${fcfa(priceOf(t))}\n  TICKET N° ${t.code}`),
    ``,
    `Voir ${plural ? "vos billets" : "votre billet"} (avec QR code) : ${link}`,
    ``,
    `Informations importantes :`,
    `- Présentez votre QR code à l'entrée (sur téléphone ou imprimé).`,
    `- Chaque billet ne peut être utilisé qu'une seule fois.`,
    `- Ne partagez pas votre QR code avec une autre personne.`,
    ``,
    `Merci d'avoir choisi TikAfrik ! — ${SITE_URL}`,
    `Service client : ${CONTACT}${PHONE ? ` · ${PHONE}` : ""}`,
  ].join("\n");

  const subject = `${sample ? "[APERÇU] " : ""}Votre ticket est confirmé : ${event.title} — commande ${order.ref}`;
  return { subject, html, text, attachments };
}

/**
 * Envoie au client l'e-mail de confirmation avec ses billets numériques (un billet par ticket :
 * affiche, numéro unique, QR code, catégorie, prix). Données lues dans la commande réelle.
 * Ne fait rien si la commande n'est pas payée, sans e-mail, ou déjà envoyée (sauf `force`).
 * Ne lève jamais d'erreur pour l'appelant sauf si `force` : un souci d'e-mail ne doit pas bloquer une vente.
 */
export async function sendOrderTicketsEmail(orderId: string, opts: { force?: boolean } = {}) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { event: true, items: true, tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } } },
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

  const { subject, html, text, attachments } = await buildTicketEmail(order, order.event, order.tickets);
  await sendMail({ to: order.customerEmail, subject, html, text, attachments });
  await db.order.update({ where: { id: orderId }, data: { emailSentAt: new Date() } });
  return { sent: true as const };
}

/** Remplace les images jointes (cid:) par des images intégrées pour afficher l'e-mail dans un navigateur. */
export function inlineCids(html: string, attachments: { cid: string; content: Buffer }[]) {
  let out = html;
  for (const a of attachments) out = out.split(`cid:${a.cid}`).join(`data:image/png;base64,${a.content.toString("base64")}`);
  return out;
}

const PLACEHOLDER_CODE = (i: number) => `TKT-APERCU${String(i + 1).padStart(4, "0")}`;

/**
 * Aperçu de l'e-mail pour une commande réelle (même en attente : les tickets n'existent pas encore, on en simule
 * un par article avec un code « APERCU ») ou pour un événement quelconque avec des billets d'exemple.
 */
export async function previewTicketEmail(src: { orderId?: string; eventId?: string }) {
  if (src.orderId) {
    const order = await db.order.findUnique({
      where: { id: src.orderId },
      include: { event: true, items: true, tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } } },
    });
    if (!order) return null;
    let tickets: MailTicket[] = order.tickets;
    let simulated = false;
    if (tickets.length === 0) {
      // commande pas encore payée : un billet d'exemple par article commandé
      simulated = true;
      const types = await db.ticketType.findMany({ where: { id: { in: order.items.map((i) => i.ticketTypeId) } } });
      tickets = order.items.flatMap((it) =>
        Array.from({ length: it.quantity }, () => ({
          code: "",
          ticketTypeId: it.ticketTypeId,
          ticketType: { name: it.name, price: it.unitPrice, color: types.find((t) => t.id === it.ticketTypeId)?.color ?? null },
        })),
      ).map((t, i) => ({ ...t, code: PLACEHOLDER_CODE(i) }));
    }
    const built = await buildTicketEmail(order, order.event, tickets, true);
    return { ...built, simulated, title: order.event.title, to: order.customerEmail };
  }
  if (src.eventId) {
    const event = await db.event.findUnique({ where: { id: src.eventId }, include: { ticketTypes: { where: { active: true }, orderBy: [{ position: "asc" }, { price: "asc" }] } } });
    if (!event) return null;
    const types = event.ticketTypes.length
      ? event.ticketTypes.slice(0, 4)
      : [{ id: "demo", name: "Standard", price: 5000, color: null }];
    const tickets: MailTicket[] = types.map((t, i) => ({ code: PLACEHOLDER_CODE(i), ticketTypeId: t.id, ticketType: { name: t.name, price: t.price, color: t.color } }));
    const order: MailOrder = {
      ref: "TKA-APERCU",
      token: "apercu",
      total: types.reduce((s, t) => s + t.price, 0),
      customerName: "Prénom Nom",
      items: types.map((t) => ({ ticketTypeId: t.id, unitPrice: t.price })),
    };
    const built = await buildTicketEmail(order, event, tickets, true);
    return { ...built, simulated: true, title: event.title, to: null as string | null };
  }
  return null;
}
