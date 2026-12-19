import { readFile } from "fs/promises";
import path from "path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { SITE_NAME, SITE_URL } from "@/lib/env";
import { fcfa, formatDateTime, formatEventDate } from "@/lib/format";
import { getReceiptData, type ReceiptTone } from "@/lib/receipt";

export const dynamic = "force-dynamic";

const COLORS: Record<ReceiptTone, { bg: string; border: string; text: string }> = {
  green: { bg: "#ECFDF5", border: "#A7F3D0", text: "#065F46" },
  amber: { bg: "#FFFBEB", border: "#FDE68A", text: "#78350F" },
  gray: { bg: "#F1F5F9", border: "#CBD5E1", text: "#334155" },
  red: { bg: "#FEF2F2", border: "#FECACA", text: "#991B1B" },
};

async function fonts() {
  try {
    const dir = path.join(process.cwd(), "src", "assets", "fonts");
    const [regular, bold] = await Promise.all([readFile(path.join(dir, "Inter-Regular.woff")), readFile(path.join(dir, "Inter-Bold.woff"))]);
    return [
      { name: "Inter", data: regular, weight: 400 as const, style: "normal" as const },
      { name: "Inter", data: bold, weight: 700 as const, style: "normal" as const },
    ];
  } catch {
    return undefined;
  }
}

/** Reçu en image (PNG) : à envoyer au client par WhatsApp ou à enregistrer. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  await requireAdmin();
  const r = await getReceiptData(params.id);
  if (!r) return new NextResponse("Commande introuvable", { status: 404 });

  const W = 720;
  const c = COLORS[r.tone];
  const rule = <div style={{ display: "flex", borderTop: "2px dashed #CBD5E1", margin: "20px 0" }} />;
  const row = (label: string, value: string, bold = false) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", fontSize: 25 }}>
      <div style={{ display: "flex", color: "#64748B" }}>{label}</div>
      <div style={{ display: "flex", color: "#0F172A", fontWeight: bold ? 700 : 400 }}>{value}</div>
    </div>
  );

  // hauteur estimée (le moteur d'image demande une hauteur fixe)
  const H =
    430 + (r.bannerNote.length > 70 ? 40 : 0) + 190 + (r.customer.email ? 36 : 0) + (r.customer.phone ? 36 : 0) +
    r.lines.length * 92 + (r.discount > 0 ? 70 : 0) + (r.paid ? 0 : 36) + 150 +
    (r.payments.length === 0 ? 40 : r.payments.length * 112) + 130;

  const res = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#FFFFFF", padding: 44, fontFamily: "Inter", color: "#0F172A" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 52, fontWeight: 700 }}>
            Tik<span style={{ color: "#DC3330" }}>{SITE_NAME.replace(/^Tik/i, "") || "Afrik"}</span>
          </div>
          <div style={{ display: "flex", marginTop: 8, fontSize: 22, fontWeight: 700, letterSpacing: 4, color: "#64748B" }}>{r.title}</div>
          <div style={{ display: "flex", marginTop: 12, fontSize: 30, fontWeight: 700 }}>{r.number}</div>
          <div style={{ display: "flex", fontSize: 22, color: "#64748B" }}>{`Commande du ${formatDateTime(r.createdAt)}`}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 26, padding: "18px 20px", borderRadius: 16, background: c.bg, border: `2px solid ${c.border}`, color: c.text, textAlign: "center" }}>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700 }}>{r.banner}</div>
          <div style={{ display: "flex", marginTop: 6, fontSize: 21 }}>{r.bannerNote}</div>
          {r.paid && r.paidAt && <div style={{ display: "flex", marginTop: 6, fontSize: 22, fontWeight: 700 }}>{`Le ${formatDateTime(r.paidAt)}`}</div>}
        </div>

        {rule}
        <div style={{ display: "flex", fontSize: 29, fontWeight: 700 }}>{r.event.title}</div>
        <div style={{ display: "flex", marginTop: 4, fontSize: 24, color: "#475569" }}>{formatEventDate(r.event.startsAt)}</div>
        <div style={{ display: "flex", fontSize: 24, color: "#475569" }}>{`${r.event.venue}, ${r.event.city}`}</div>

        {rule}
        {row("Client", r.customer.name ?? "—")}
        {r.customer.email && row("E-mail", r.customer.email)}
        {r.customer.phone && row("Téléphone", r.customer.phone)}

        {rule}
        {r.lines.map((l, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 27 }}>{`${l.quantity} × ${l.name}`}</div>
              <div style={{ display: "flex", fontSize: 21, color: "#64748B" }}>{`${fcfa(l.unitPrice)} l'unité`}</div>
            </div>
            <div style={{ display: "flex", fontSize: 27, fontWeight: 700 }}>{fcfa(l.total)}</div>
          </div>
        ))}

        {rule}
        {r.discount > 0 && row("Sous-total", fcfa(r.subtotal))}
        {r.discount > 0 && row(`Réduction${r.couponCode ? ` (${r.couponCode})` : ""}`, `− ${fcfa(r.discount)}`)}
        {row(r.paid ? "Montant payé" : "Montant de la commande", fcfa(r.total), true)}
        {!r.paid && row("Montant encaissé", fcfa(0))}

        {rule}
        <div style={{ display: "flex", fontSize: 21, fontWeight: 700, letterSpacing: 2, color: "#64748B", marginBottom: 10 }}>TRANSACTIONS</div>
        {r.payments.length === 0 ? (
          <div style={{ display: "flex", fontSize: 23, color: "#64748B" }}>{r.manual ? "Paiement reçu hors plateforme." : "Aucune tentative de paiement enregistrée."}</div>
        ) : (
          r.payments.map((p, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", marginBottom: 10, padding: "12px 16px", borderRadius: 14, background: "#F8FAFC" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, fontWeight: 700 }}>
                <div style={{ display: "flex" }}>{p.label}</div>
                <div style={{ display: "flex", color: COLORS[p.tone].text }}>{p.statusLabel}</div>
              </div>
              <div style={{ display: "flex", fontSize: 19, color: "#64748B" }}>{p.reference}</div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 21, color: "#475569" }}>
                <div style={{ display: "flex" }}>{formatDateTime(p.at)}</div>
                <div style={{ display: "flex", fontWeight: 700 }}>{fcfa(p.amount)}</div>
              </div>
            </div>
          ))
        )}

        {rule}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: 22, color: "#64748B" }}>
          <div style={{ display: "flex", fontWeight: 700, color: "#334155" }}>{`Merci d'avoir choisi ${SITE_NAME} !`}</div>
          <div style={{ display: "flex" }}>{SITE_URL.replace(/^https?:\/\//, "")}</div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts: await fonts() },
  );
  res.headers.set("Content-Disposition", `attachment; filename="${r.number}.png"`);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
