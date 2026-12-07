import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Application interne entièrement liée à l'utilisateur connecté :
  // rendu dynamique classique, pas de pré-rendu statique des pages protégées.
  cacheComponents: false,
  poweredByHeader: false,
  experimental: {
    // Import de listes Excel/CSV (5 Mo maximum, vérifié côté serveur)
    serverActions: { bodySizeLimit: "6mb" },
  },
  serverExternalPackages: ["exceljs", "@react-pdf/renderer"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
