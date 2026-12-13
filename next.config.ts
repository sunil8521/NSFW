import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  // Opt-in to Next.js 16 Cache Components architecture
  cacheComponents: true,
  partialPrefetching: true,
  // Semantic cache lifetime definitions replacing legacy revalidate
  cacheLife: {
    realtime: {
      stale: 15,
      revalidate: 30,
      expire: 60,
    },
    catalog: {
      stale: 300,
      revalidate: 900,
      expire: 86400,
    },
    content: {
      stale: 3600,
      revalidate: 7200,
      expire: 604800,
    },
  },
  // Bundle optimization: tree-shake heavy icons and client libraries
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
    },
    optimizePackageImports: [
      "lucide-react",
      "react-icons",
      "framer-motion",
      "@tanstack/react-query",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [
      {
        pathname: "/api/image-proxy",
      },
      {
        pathname: "/**",
        search: "",
      },
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.imagetwist.com",
      },
      {
        protocol: "https",
        hostname: "imagetwist.com",
      },
      {
        protocol: "https",
        hostname: "thumb.tapecontent.net",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
};

export default nextConfig;
