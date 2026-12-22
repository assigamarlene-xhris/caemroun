import { SITE_NAME, SITE_URL } from "./env";
import { mailConfigured, sendMail } from "./mail";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Adresse qui reçoit les alertes (nouvelle inscription, événement à valider…) */
export const adminInbox = () => process.env.ADMIN_NOTIFY_EMAIL || process.env.CONTACT_EMAIL || process.env.SMTP_USER || "";

/**
 * Petit e-mail de notification. Jamais bloquant : sans SMTP ou en cas d'erreur, on journalise et on continue.
 */
export async function notify(to: string, subject: string, lines: string[], cta?: { label: string; path: string }) {
  if (!to || !mailConfigured()) return;
  const link = cta ? `${SITE_URL}${cta.path}` : null;
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:520px;margin:auto;color:#111827;line-height:1.6;font-size:15px">
  <p style="font-size:20px;font-weight:800;margin:0 0 16px"><span style="color:#C30B44">${esc(SITE_NAME)}</span></p>
  ${lines.map((l) => `<p style="margin:0 0 10px">${esc(l)}</p>`).join("")}
  ${link ? `<p style="margin:18px 0"><a href="${link}" style="background:#C30B44;color:#fff;text-decoration:none;font-weight:700;padding:11px 22px;border-radius:999px;display:inline-block">${esc(cta!.label)}</a></p>` : ""}
  <p style="color:#9CA3AF;font-size:12px;margin-top:24px">${esc(SITE_NAME)} · ${esc(SITE_URL.replace(/^https?:\/\//, ""))}</p></div>`;
  const text = [...lines, link ? `${cta!.label} : ${link}` : ""].filter(Boolean).join("\n\n");
  try {
    await sendMail({ to, subject, html, text });
  } catch (e) {
    console.error("[notify] e-mail non envoyé", subject, e);
  }
}
