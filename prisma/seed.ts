import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || password.length < 8) {
    throw new Error("Définissez ADMIN_EMAIL et ADMIN_PASSWORD (8 caractères minimum) dans .env avant de lancer le seed.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await db.admin.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });
  console.log(`✔ Compte admin prêt : ${email}`);

  // Badges d'exemple (uniquement si aucun badge n'existe) : à modifier depuis Admin → Badges
  if ((await db.badge.count()) === 0) {
    await db.badge.createMany({
      data: [
        { label: "Promo spéciale", color: "red", position: 1 },
        { label: "Soirée de gala", color: "purple", position: 2 },
        { label: "Édition spéciale", color: "amber", position: 3 },
      ],
    });
    console.log("✔ Badges d'exemple créés");
  }

  // Événement de démonstration (uniquement si la base ne contient encore aucun événement)
  if ((await db.event.count()) === 0) {
    const startsAt = new Date(Date.now() + 21 * 24 * 3600_000);
    startsAt.setUTCHours(18, 0, 0, 0); // 19h00 heure du Cameroun

    await db.event.create({
      data: {
        slug: "soiree-demo",
        title: "Soirée démo | Yaoundé",
        startsAt,
        venue: "Palais Polyvalent des Sports de Yaoundé, Carrefour Warda",
        city: "Yaoundé, Cameroun",
        organizerName: "Tick237 Live",
        posterUrl: "/poster-placeholder.svg",
        published: true,
        description:
          "Événement de démonstration.\n\nModifiez ou supprimez-le depuis l'espace admin, puis créez vos vrais événements.",
        conditions:
          "• Pièce d'identité exigée à l'entrée.\n• Les tickets ne sont ni échangés ni remboursés.\n• Chaque QR code ne peut être scanné qu'une seule fois.",
        ticketTypes: {
          create: [
            { name: "Standard", price: 5000, quantity: 300, sold: 300, position: 1, details: "Accès général debout." },
            { name: "Prestige", price: 10000, quantity: 200, sold: 200, position: 2, details: "Accès gradins." },
            { name: "VIP", price: 50000, quantity: 200, sold: 150, position: 3, details: "Placement réservé, une boisson offerte." },
            { name: "VVIP", price: 100000, quantity: 50, sold: 46, position: 4, details: "Table réservée, service dédié et accès backstage." },
          ],
        },
      },
    });
    console.log("✔ Événement de démonstration créé : /events/soiree-demo");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
