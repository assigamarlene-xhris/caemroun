import { SiteHeader } from "@/components/SiteHeader";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SITE_NAME, SITE_URL } from "@/lib/env";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: `Comment ${SITE_NAME} collecte, utilise et protège vos données lors de l'achat de tickets d'événements.`,
  alternates: { canonical: "/confidentialite" },
};

const CONTACT = process.env.CONTACT_EMAIL || "contact@tikafrik.store";
const UPDATED = "11 décembre 2026";

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-8 text-[17px] font-extrabold">{children}</h2>;
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <SiteHeader />

      <main className="mx-auto max-w-3xl px-4 py-8 text-[14px] leading-relaxed text-gray-700">
        <h1 className="text-[24px] font-extrabold text-ink">Politique de confidentialité</h1>
        <p className="mt-1 text-[13px] text-gray-500">Dernière mise à jour : {UPDATED}</p>

        <H2>Compte facultatif</H2>
        <p>Si vous créez un compte, nous conservons votre nom, votre adresse e-mail et votre code sous forme chiffrée, pour vous montrer vos billets.</p>

        <H2>Qui sommes-nous ?</H2>
        <p>
          {SITE_NAME} ({SITE_URL.replace(/^https?:\/\//, "")}) est un site de revente de tickets : nous achetons des pass pour des événements et nous les
          revendons en ligne. Nous hébergeons aussi des événements d'organisateurs indépendants, dont nous encaissons les ventes moyennant une
          commission. Nous n'organisons pas ces événements ; leur programme et leurs conditions d'accès relèvent de leurs organisateurs.
        </p>

        <H2>Les données que nous collectons</H2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Pour acheter un ticket :</strong> votre nom, votre adresse e-mail, votre numéro de téléphone et votre pays.
          </li>
          <li>
            <strong>Votre commande :</strong> les événements et pass choisis, le montant, le statut du paiement et les tickets émis (identifiant unique et
            QR code).
          </li>
          <li>
            <strong>Sur votre appareil :</strong> votre choix de thème et vos événements favoris sont mémorisés dans votre navigateur. Nous n'utilisons pas de
            cookies publicitaires.
          </li>
        </ul>

        <H2>Pourquoi nous les utilisons</H2>
        <ul className="list-disc space-y-1 pl-5">
          <li>traiter votre commande et confirmer votre paiement ;</li>
          <li>vous envoyer vos tickets et votre confirmation par e-mail ;</li>
          <li>vous répondre si vous nous contactez, et gérer un éventuel remboursement ;</li>
          <li>lutter contre la fraude et respecter nos obligations légales et comptables.</li>
        </ul>

        <H2>Le paiement</H2>
        <p>
          Le paiement est réalisé sur la page sécurisée de nos prestataires (GeniusPay ou Fapshi, selon le moyen choisi). {SITE_NAME} ne voit et ne conserve
          jamais votre numéro de carte bancaire ni votre code secret Mobile Money : nous recevons seulement la confirmation que le paiement a réussi ou échoué.
        </p>

        <H2>Avec qui nous partageons vos données</H2>
        <p>Uniquement avec les services nécessaires au fonctionnement du site :</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>nos prestataires de paiement (GeniusPay, Fapshi) ;</li>
          <li>notre hébergeur et notre base de données, pour faire fonctionner le site ;</li>
          <li>notre messagerie, pour l'envoi de vos tickets par e-mail ;</li>
          <li>l'organisateur de l'événement : il voit vos nom et prénom sur ses ventes pour contrôler l'entrée, mais ni votre e-mail ni votre téléphone.</li>
        </ul>
        <p className="mt-2">Nous ne vendons pas vos données et ne les cédons pas à des fins publicitaires.</p>

        <H2>Combien de temps nous les gardons</H2>
        <p>
          Vos données sont conservées le temps nécessaire à la gestion de votre commande, au suivi d'une éventuelle réclamation et au respect de nos
          obligations légales et comptables, puis supprimées ou anonymisées.
        </p>

        <H2>Vos droits</H2>
        <p>
          Vous pouvez demander l'accès à vos données, leur correction ou leur suppression, dans la limite de nos obligations légales. Écrivez-nous à{" "}
          <a href={`mailto:${CONTACT}`} className="font-semibold text-brand hover:underline">
            {CONTACT}
          </a>{" "}
          en indiquant votre numéro de commande : nous vous répondrons dans les meilleurs délais.
        </p>

        <H2>Sécurité</H2>
        <p>
          Les échanges avec le site sont chiffrés (HTTPS), vos tickets sont protégés par un lien personnel difficile à deviner, et l'accès à l'administration du
          site est réservé à notre équipe.
        </p>

        <H2>Modifications</H2>
        <p>Nous pouvons mettre à jour cette politique ; la date en haut de la page indique la dernière version.</p>
      </main>
      <SiteFooter />
    </div>
  );
}
