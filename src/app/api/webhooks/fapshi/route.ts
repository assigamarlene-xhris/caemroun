import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fapshiConfigured, fapshiGetStatus } from "@/lib/fapshi";
import { applyGatewayStatus } from "@/lib/orders";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Webhook Fapshi (à renseigner dans le tableau de bord Fapshi, sur le service concerné).
 * Le contenu reçu n'est jamais cru sur parole : on lit seulement `transId`, puis on redemande
 * le statut réel à l'API Fapshi avant de valider quoi que ce soit.
 */
export async function POST(req: Request) {
  if (!rateLimit(`fapshi-hook:${clientIp(req.headers)}`, 120, 60_000)) {
    return NextResponse.json({ error: "Trop de requêtes" }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as { transId?: unknown } | null;
  const transId = typeof body?.transId === "string" ? body.transId : null;
  if (!transId || !/^[A-Za-z0-9_-]{6,40}$/.test(transId)) {
    return NextResponse.json({ error: "transId manquant ou invalide" }, { status: 400 });
  }
  if (!(await fapshiConfigured())) return NextResponse.json({ error: "Fapshi non configuré" }, { status: 503 });

  try {
    const known = await db.payment.findUnique({ where: { reference: transId }, select: { id: true } });
    const real = await fapshiGetStatus(transId);

    // Le webhook peut arriver avant que le paiement soit enregistré : on retrouve la commande via sa référence
    let token: string | null = null;
    if (!known && real.externalId) {
      const order = await db.order.findUnique({ where: { ref: real.externalId }, select: { token: true } });
      token = order?.token ?? null;
    }
    if (!known && !token) return NextResponse.json({ received: true, ignored: true });

    await applyGatewayStatus(transId, real.status, real.amount, token, "fapshi");
    return NextResponse.json({ received: true });
  } catch (e) {
    console.error("[webhook fapshi] traitement impossible", e);
    return NextResponse.json({ error: "Erreur de traitement" }, { status: 500 }); // Fapshi réessaiera
  }
}
