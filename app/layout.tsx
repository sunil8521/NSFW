import { Suspense } from "react";
import type { Metadata } from "next";
import { Space_Grotesk, Inter } from "next/font/google";
import "./globals.css";
import SiteLayout from "@/components/SiteLayout";
import AgeGateServer from "@/components/AgeGateServer";
import Providers from "@/app/providers";
import { SITE_NAME, getSiteUrl } from "@/lib/seo";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  referrer: "no-referrer",
  title: {
    default: `${SITE_NAME} | Trending Adult Photos & Streaming Videos`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Discover trending desi albums, high-definition adult photo galleries, and HD streaming videos on Desi Hot Pic. Strictly 18+ adults only.",
  keywords: [
    "Desi Hot Pic",
    "desi photos",
    "desi albums",
    "babe galleries",
    "adult streaming videos",
    "trending clips",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: `${SITE_NAME} | Trending Adult Photos & Streaming Videos`,
    description:
      "Discover trending desi albums, high-definition adult photo galleries, and HD streaming videos on Desi Hot Pic.",
    url: "/",
    images: [
      {
        url: "/logo.png",
        width: 512,
        height: 512,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | Trending Adult Photos & Streaming Videos`,
    description:
      "Discover trending desi albums, high-definition adult photo galleries, and HD streaming videos.",
    images: ["/logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-video-preview": -1,
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/logo.png",
  },
  other: {
    rating: "adult",
    RATING: "RTA-5042-1996-1400-1577-RTA",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} h-full antialiased bg-[#090909] text-[#f5f5f5]`}
      style={{ colorScheme: "dark", backgroundColor: "#090909" }}
    >
      <body className="min-h-full flex flex-col bg-[#0a0a0a] text-[#f5f5f5] font-body">
        <Providers>
          <SiteLayout
            ageGate={
              <Suspense fallback={null}>
                <AgeGateServer />
              </Suspense>
            }
          >
            {children}
          </SiteLayout>
        </Providers>
      </body>
    </html>
  );
}
