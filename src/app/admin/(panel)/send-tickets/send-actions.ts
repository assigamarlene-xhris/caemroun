"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { sendManualTickets } from "@/lib/manual-tickets";
import { OrderError } from "@/lib/orders";

export type SendTicketsResult = {
  /** ok = billets envoyés · warn = billets créés mais e-mail non parti · err = rien n'a été créé */
  status: "ok" | "warn" | "err";
  message: string;
  orderId?: string;
};

export async function sendManualTicketsAction(formData: FormData): Promise<SendTicketsResult> {
  const session = await requireAdmin();

  const eventId = String(formData.get("event") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  // un champ « qty_<id du type de billet> » par catégorie
  const items: { ticketTypeId: string; quantity: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("qty_")) items.push({ ticketTypeId: key.slice(4), quantity: Number(value) });
  }
  if (!eventId) return { status: "err", message: "Choisissez un événement." };

  try {
    const r = await sendManualTickets({ eventId, email, name, items, adminEmail: session.email });
    revalidatePath("/admin/send-tickets"); // met à jour les places restantes affichées
    const billets = `${r.tickets} billet${r.tickets > 1 ? "s" : ""}`;
    if (r.emailSent) {
      return { status: "ok", message: `✓ ${billets} envoyé${r.tickets > 1 ? "s" : ""} à ${email.toLowerCase()} (commande ${r.ref}).`, orderId: r.orderId };
    }
    return {
      status: "warn",
      message: `${billets} créé${r.tickets > 1 ? "s" : ""} (commande ${r.ref}) mais l'e-mail n'a pas pu partir : ${r.emailError}. Ouvrez la commande pour le renvoyer.`,
      orderId: r.orderId,
    };
  } catch (e) {
    if (e instanceof OrderError) return { status: "err", message: e.message };
    console.error("[send-tickets] échec", e);
    return { status: "err", message: "Erreur inattendue : rien n'a été envoyé. Réessayez, ou vérifiez la commande dans « Commandes »." };
  }
}
