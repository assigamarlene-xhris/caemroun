# TikAfrik : billetterie en ligne

Site de vente de tickets (interface calquée sur Tikerama) avec espace admin et paiement **GeniusPay**.

**Stack** : Next.js 14 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL

Paiements : **GeniusPay** et **Fapshi** (MTN MoMo / Orange Money), activables séparément depuis l'admin.

## Ce que fait le site

**Côté public**
- `/` liste des événements à venir
- `/events/[slug]` page événement : affiche, onglets Tickets / Détails / Conditions, cartes de tickets avec badges **Sold out**, **Places limitées**, **Bientôt épuisé**, sélecteur de quantité, « Détails du ticket », panier du bas (total, code coupon, Continuer)
- `/checkout/[token]` récapitulatif de commande avec compte à rebours (les places sont gardées 20 min)
- Fenêtre de paiement : pays, Mobile Money / Carte bancaire, puis nom, e-mail et téléphone, puis redirection GeniusPay
- `/orders/[token]` tickets avec QR code après paiement (impression / PDF, lien WhatsApp)

**Côté admin** (`/admin`), avec barre latérale
- Tableau de bord : chiffre d'affaires, tickets vendus, commandes en attente, ventes des 14 derniers jours
- **Badges** : créez des badges colorés (« Promo spéciale », « Soirée de gala »…) et attribuez-les à un événement ou à un type de ticket ; ils s'affichent sur le site
- **Paiements** (Paramètres) : activer / désactiver GeniusPay et Fapshi, choisir sandbox ou production
- **Référencement SEO** (Paramètres) : description du site, image de partage, code Google Search Console, contrôle des événements ; titre et description Google par événement avec aperçu
- Événements : titre, date, lieu, organisateur, affiche (upload ou lien), détails, conditions, publié / brouillon
- **Types de tickets** par événement : nom, prix, **nombre de pass**, max par commande, détails, ordre, visible, « Forcer Sold out », dates de début et de fin de vente
- Commandes : recherche, filtres, détail, « Revérifier le paiement », « Marquer comme payée » (cash / virement), « Annuler »
- Coupons : pourcentage ou montant fixe, limite d'utilisations, date d'expiration, par événement
- Contrôle d'entrée : scan du QR (caméra) ou saisie du code, un ticket ne passe qu'une fois

## Installation

```bash
npm install
cp .env.example .env        # puis remplir les valeurs
npm run db:push             # crée les tables
npm run db:seed             # crée le compte admin + un événement de démo
npm run dev                 # http://localhost:3000
```

Admin : `http://localhost:3000/admin` avec `ADMIN_EMAIL` / `ADMIN_PASSWORD` du `.env`.
`AUTH_SECRET` : générer avec `openssl rand -base64 32`.

## Brancher GeniusPay

1. Dashboard GeniusPay → **Paramètres → API** : copier `pk_…` et `sk_…` dans `GENIUSPAY_API_KEY` / `GENIUSPAY_API_SECRET`. Commencer avec les clés **sandbox** (`pk_sandbox_…`).
2. Créer un **webhook** (dashboard, ou `POST /api/v1/merchant/webhooks`) :
   - URL : `https://TON-DOMAINE/api/webhooks/geniuspay`
   - Événements : `payment.success`, `payment.failed`, `payment.cancelled`, `payment.expired`
   - Copier le secret `whsec_…` (affiché une seule fois) dans `GENIUSPAY_WEBHOOK_SECRET`.
3. Renseigner `APP_URL` avec l'URL publique du site : GeniusPay y renvoie le client après paiement.

Comment le paiement est géré :
- Mobile Money → `payment_method: "pawapay"` (opérateur MTN/Orange détecté depuis le numéro) pour les pays couverts ; carte → `payment_method: "card"` ; si GeniusPay refuse la méthode directe ou si le pays n'est pas couvert, le site bascule automatiquement sur **la page de paiement hébergée GeniusPay**. `GENIUSPAY_FORCE_CHECKOUT=true` force cette page pour tous.
- Le webhook est vérifié (HMAC-SHA256 sur `timestamp.corps`, tolérance 5 min) puis la commande passe en « Payée » et les tickets sont générés.
- Sécurité en plus du webhook : au retour du client (et toutes les 4 s sur la page d'attente), le site interroge GeniusPay (`GET /payments/{reference}`), donc un webhook raté ne bloque pas une vente.
- Le montant reçu est comparé au total de la commande ; en cas d'écart, la commande n'est pas validée et une note apparaît dans l'admin.
- Les montants sont envoyés en F CFA (1 XAF = 1 XOF).

## Domaine, sitemap et partage

- Le site se présente toujours sous `https://tikafrik.store` (`SITE_URL`) : sitemap, canonical, e-mails. Les anciennes adresses (`pne-seven.vercel.app`, `www.tikafrik.store`) sont redirigées en 301 vers ce domaine (variable `REDIRECT_HOSTS` pour changer la liste ; les routes `/api` ne sont jamais redirigées).
- Dans Vercel, `APP_URL` doit valoir `https://tikafrik.store`.
- Image de partage (WhatsApp, Facebook, X…) générée automatiquement : une image de marque pour le site, et pour chaque événement une image avec l'affiche, le titre, la date, le lieu et le prix de départ. Pour imposer votre propre image au site, renseignez-la dans Admin → Référencement.
- Pour vérifier un partage : le débogueur de partage Facebook (developers.facebook.com/tools/debug) ou un simple envoi du lien dans WhatsApp.

## E-mails des tickets (Hostinger)

Après chaque paiement confirmé, le client reçoit un e-mail de billetterie : confirmation, puis **un vrai billet numérique par ticket** (partie gauche : affiche, titre, artistes, date, lieu, cartouche de prix ; partie détachable : numéro unique `TKT-XXXXXXXXXX`, QR code, catégorie, prix), le récapitulatif de la commande et les consignes.

- **Une couleur par catégorie**, comme sur les billets imprimés : Standard vert, Prestige terracotta, VIP marron, VVIP or. La couleur se déduit du nom ; elle se force dans la fiche du ticket (champ « Couleur du pass »). La même couleur apparaît en liseré sur la carte du pass dans la page de l'événement.
- Le champ « Artiste(s) à l'affiche » de l'événement s'affiche sur le billet.
- Format compact : sur ordinateur le billet est horizontal (affiche à gauche, QR code à droite) ; sur téléphone l'affiche passe en haut et le QR code se place à côté du numéro, ce qui divise environ par deux la hauteur de l'e-mail. Date, heure, lieu complet et lien Google Maps sont aussi en texte sous les billets.
- Sans affiche (ou si elle est en WebP, format non lu par le générateur d'image), le billet est généré avec un fond de couleur. Si la génération d'image échoue, le billet passe en version texte : l'e-mail part toujours.
- Pied de page : variables facultatives `CONTACT_PHONE` et `SOCIAL_*` (voir `.env.example`).
- Le QR code encode le code du ticket, comme sur la page de commande : il est lu par le contrôle d'entrée existant.

1. Dans Hostinger (hPanel → E-mails), créez une boîte du domaine, par exemple `billets@tikafrik.store`.
2. Dans Vercel, ajoutez `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS` et `MAIL_FROM` (voir `.env.example`), puis redéployez.
3. Admin → **E-mails** : envoyez-vous un e-mail de test.
4. Sur une commande payée, le bouton « Renvoyer » de la fiche commande réexpédie les tickets. Un échec d'e-mail n'annule jamais une vente.

Pour que les messages n'arrivent pas en spam, vérifiez dans Hostinger que les enregistrements SPF et DKIM du domaine sont actifs.

## Organisateurs tiers et commission

- Public : page `/vendre` (présentation) → `/espace/inscription`. Compte créé, puis validé par vous (ou automatiquement, au choix).
- Espace organisateur `/espace` : tableau de bord, ses événements et tickets, ses ventes, contrôle d'entrée limité à ses tickets, profil et numéro de reversement. Il ne voit jamais l'e-mail ni le téléphone des acheteurs.
- Un événement d'organisateur est soumis à votre validation avant publication (désactivable). Admin → **Organisateurs** : valider les comptes, refuser un événement avec un motif, suspendre un compte (ses événements sont dépubliés).
- **Commission** : taux par défaut et règles d'inscription dans Admin → Paramètres → *Organisateurs et commission*, taux spécifique possible par organisateur. Le taux est figé sur chaque commande au moment du paiement.
- **Reversements** : tout l'argent arrive sur votre compte de paiement ; chaque organisateur a un solde (ventes − commission − reversements). Après avoir envoyé l'argent, enregistrez le reversement sur sa fiche : il est prévenu par e-mail.
- Variable facultative `ADMIN_NOTIFY_EMAIL` : adresse qui reçoit les alertes (nouvelle inscription, événement à valider). Par défaut `CONTACT_EMAIL`.

## Confirmer une commande à la main et voir l'e-mail

- **Commande en attente** (ou expirée) : dans Admin → Commandes → la commande, le bloc « Confirmer le paiement manuellement » permet de valider le paiement après vérification (référence de la transaction facultative, case pour envoyer ou non l'e-mail). Les tickets sont générés et le client reçoit son e-mail. L'action est notée dans la commande (qui, quand, référence).
- **Aperçu des e-mails** (Admin → Paramètres → Aperçu des e-mails, ou le bouton « Voir l'e-mail de cette commande ») : affiche l'e-mail exactement comme le recevra le client, sur ordinateur ou téléphone, pour n'importe quel événement (billets d'exemple) ou n'importe quelle commande, même en attente (billets simulés, codes « APERCU »). Rien n'est envoyé au client ; un champ permet de s'envoyer l'aperçu à soi-même.

## Localisation Google Maps

Sur la page d'un événement, le bouton « Voir sur Google Maps » ouvre le lieu (et l'itinéraire) dans Google Maps ou l'app Maps du téléphone. Le même lien est dans l'e-mail des tickets. Par défaut le site cherche « lieu + ville » ; pour un emplacement exact, collez dans la fiche de l'événement le lien « Partager » de Google Maps (seuls les liens Google Maps sont acceptés).

## Thème, villes, étiquettes

- Bouton lune / soleil (en-tête du site) : bascule entre le thème clair et le thème **bordeaux**, mémorisé sur l'appareil.
- L'accueil propose un filtre par ville dès que les événements sont dans plusieurs villes (ville = ce qui précède la virgule dans le champ « Ville »).
- Étiquettes de pass : choix manuel dans la fiche du ticket (Fortement recommandé, Plus demandé, Meilleure offre) ; automatiques : « Plus demandé » (pass le plus vendu), « Places limitées », « Bientôt épuisé », « Sold out ». Désactivables par ticket.

## Brancher Fapshi

Fapshi est **désactivé par défaut** : rien ne change pour vos clients tant que vous ne l'activez pas.

1. Dans Vercel, ajoutez `FAPSHI_API_USER` et `FAPSHI_API_KEY` (clés sandbox pour commencer), puis redéployez.
2. Dans le tableau de bord Fapshi, renseignez le webhook : `https://TON-DOMAINE/api/webhooks/fapshi`.
3. Admin → **Paiements** : choisissez « Test (sandbox) », cochez **Activer Fapshi**, enregistrez. Faites un achat d'essai, puis passez en « Production » avec les clés live.

Fonctionnement : le client est redirigé vers la page de paiement Fapshi (Cameroun, MTN MoMo / Orange Money). Le webhook n'est jamais cru sur parole : le site redemande le statut à Fapshi avant de valider la commande. Le retour du client et la page d'attente font la même vérification, donc un webhook raté ne bloque pas une vente. Quand GeniusPay et Fapshi sont tous deux actifs, le client choisit au moment de payer.

## Gestion des places (anti-survente)

- Quand le client clique sur **Continuer**, les places sont **réservées** (`reserved`) avec une requête SQL atomique : impossible de vendre plus que le stock.
- Réservation de 20 min (`RESERVATION_MINUTES`), prolongée de 30 min une fois le paiement lancé (`PAYMENT_GRACE_MINUTES`).
- Les réservations expirées sont libérées automatiquement à chaque visite. Route optionnelle pour un cron : `GET /api/cron/expire` avec `Authorization: Bearer <CRON_SECRET>`.
- Si un paiement arrive **après** l'expiration et que les places ont été revendues, la commande passe en **« À rembourser »** (alerte sur le tableau de bord).
- Badges : « Bientôt épuisé » quand il reste 10 % ou moins, « Places limitées » à 30 % ou moins, « Sold out » à 0 (ou forcé par l'admin).

## Déploiement

- **Vercel** (site) + base PostgreSQL (Railway, Neon ou Supabase). Variables d'environnement identiques à `.env.example`. Le build lance `prisma generate`.
- **Railway** : `npm run build` puis `npm start`.
- Après le premier déploiement : lancer `npm run db:push` et `npm run db:seed` une fois, avec `DATABASE_URL` de production.
- Avec Supabase : `DATABASE_URL` = URL poolée (port 6543, ajouter `?pgbouncer=true`), `DIRECT_URL` = URL directe (port 5432).

## À savoir

- Les affiches envoyées depuis l'admin sont stockées dans la base (3 Mo max) : pas de stockage de fichiers à configurer.
- Les heures sont affichées et saisies en **heure du Cameroun** (UTC+1).
- Après mise à jour, lancez `npm run db:push` (le build le fait déjà) : nouvelles tables `Badge` et `Setting`, nouvelles colonnes SEO et `Payment.provider`.
- Les logos Mobile Money / carte sont des pictogrammes simplifiés : remplacez `src/components/PaymentLogos.tsx` par les logos officiels si vous en avez les droits.
- Le bouton « S'abonner » et le cœur sont enregistrés dans le navigateur du visiteur (pas de compte utilisateur).
- Pas d'envoi d'e-mail : le client voit ses tickets sur la page de confirmation (lien conservé, partage WhatsApp).
