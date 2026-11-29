import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const urlSupabase = supabaseUrl ? new URL(supabaseUrl) : null;

const patronesImagen = urlSupabase
  ? [
      {
        protocol: urlSupabase.protocol.replace(":", "") as "http" | "https",
        hostname: urlSupabase.hostname,
        ...(urlSupabase.port ? { port: urlSupabase.port } : {}),
      },
    ]
  : [];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: patronesImagen,
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
