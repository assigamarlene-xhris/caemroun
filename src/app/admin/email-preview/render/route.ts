import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { inlineCids, previewTicketEmail } from "@/lib/ticket-email";

export const dynamic = "force-dynamic";

/** Affiche l'e-mail tel que le recevra le client (images intégrées), sans rien envoyer. Réservé à l'admin. */
export async function GET(req: Request) {
  await requireAdmin();
  const url = new URL(req.url);
  const p = await previewTicketEmail({ orderId: url.searchParams.get("order") ?? undefined, eventId: url.searchParams.get("event") ?? undefined });
  if (!p) return new NextResponse("<p style='font-family:sans-serif;padding:24px'>Choisissez un événement ou une commande.</p>", { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
  return new NextResponse(inlineCids(p.html, p.attachments), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
