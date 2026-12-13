"use client";

import { usePathname } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Suspense } from "react";

function LayoutChrome({
  children,
  ageGate,
}: {
  children: React.ReactNode;
  ageGate?: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthOrAdmin =
    pathname?.startsWith("/admin") ||
    pathname === "/sign-in" ||
    pathname === "/sign-up";

  const isLegalOrAuthOrAdmin =
    isAuthOrAdmin ||
    pathname === "/age-verification" ||
    pathname === "/dmca" ||
    pathname === "/takedown" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/2257";

  if (isAuthOrAdmin) {
    return <main className="min-h-screen bg-[#0a0a0a]">{children}</main>;
  }

  return (
    <>
      <Header />
      <main className="flex-1 pt-18 sm:pt-20 md:pt-24">{children}</main>
      <Footer />
      {!isLegalOrAuthOrAdmin && ageGate}
    </>
  );
}

export default function SiteLayout({
  children,
  ageGate,
}: {
  children: React.ReactNode;
  ageGate?: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0a0a0a] flex-1 pt-18 sm:pt-20 md:pt-24">
          {children}
        </main>
      }
    >
      <LayoutChrome ageGate={ageGate}>{children}</LayoutChrome>
    </Suspense>
  );
}
