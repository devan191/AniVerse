import type { NextConfig } from "next";

// Vercel knows the address it gives the site. A domain of our own goes in NEXT_PUBLIC_SITE_URL.
const site = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // Read from disk while running, so ship it with the server.
  outputFileTracingIncludes: { "/**": ["./data/films.json"] },
  env: {
    // Keeps each version of the site from reading what an older one has cached.
    BUILD: process.env.VERCEL_GIT_COMMIT_SHA ?? Date.now().toString(36),
    ...(site && { NEXT_PUBLIC_SITE_URL: site }),
    // Kitsu's server can be far from the visitor, so on Vercel pictures pass through /art, where its network keeps
    // nearby copies. Elsewhere they come straight from Kitsu.
    ...(process.env.VERCEL && { ART: "/art" }),
  },
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  // The stylesheet is small. Sending it inside the page saves a round trip
  // before anything can be drawn.
  experimental: {
    inlineCss: true,
    // Without a database server, every process that builds pages runs its own copy of the database. One is enough.
    ...(!process.env.DATABASE_URL && { cpus: 1 }),
  },
  async headers() {
    return [
      {
        // These file names contain a content hash, so they never change.
        source: "/:folder(media|fonts)/:path*.:type(avif|webp|webm|mp4|woff2)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
