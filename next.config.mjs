/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    // upload d'affiche depuis l'admin (formulaire avec fichier)
    serverActions: { bodySizeLimit: "4mb" },
    // polices du billet envoyé par e-mail : à embarquer dans les fonctions serveur (lues avec fs à l'exécution)
    outputFileTracingIncludes: {
      "/api/**": ["./src/assets/fonts/**"],
      "/admin/**": ["./src/assets/fonts/**"],
      "/espace/**": ["./src/assets/fonts/**"],
      "/checkout/**": ["./src/assets/fonts/**"],
      "/orders/**": ["./src/assets/fonts/**"],
    },
  },
};
export default nextConfig;
