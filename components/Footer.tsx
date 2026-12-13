"use client";

import Link from "next/link";
import Image from "next/image";
import { FaHeart } from "react-icons/fa6";

const CATEGORY_LINKS = [
  { label: "Trending", href: "/category/trending" },
  { label: "Desi", href: "/category/desi" },
  { label: "Babe", href: "/category/babe" },
  { label: "Couple", href: "/category/couple" },
  { label: "Solo", href: "/category/solo" },
  { label: "Webcam", href: "/category/webcam" },
  { label: "Amateur", href: "/category/amateur" },
];

const LEGAL_LINKS = [
  { label: "DMCA Notice", href: "/dmca" },
  { label: "18 U.S.C. 2257 Record-Keeping", href: "/2257" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Content Removal / Takedown", href: "/takedown" },
  { label: "Age Verification & Consent", href: "/age-verification" },
];

export default function Footer() {
  return (
    <footer className="border-t border-[#262626] bg-[#070707] text-[#a3a3a3] pt-14 pb-8 px-4 sm:px-6 lg:px-8 mt-16">
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Top Section: Brand + Links Grid (2 columns on mobile/small devices) */}
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Brand Info (Full width on mobile/tablet, 2 cols on desktop) */}
          <div className="col-span-2 lg:col-span-2 space-y-4">
            <Link href="/" className="inline-block group">
              <div className="relative h-16 w-52 sm:h-20 sm:w-64 md:h-24 md:w-80 transition-transform duration-200 group-hover:scale-105 drop-shadow-[0_4px_20px_rgba(229,46,46,0.25)]">
                <Image
                  src="/logo.png"
                  alt="Desi Hot Pic"
                  fill
                  className="object-contain object-left"
                />
              </div>
            </Link>

            <p className="text-xs text-[#888] leading-relaxed max-w-sm">
              Your premier destination for trending Desi hot photos, viral videos, and exclusive model galleries. Curated daily for consenting adult audiences.
            </p>
          </div>

          {/* Column 1: Categories */}
          <div className="col-span-1 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Categories
            </h4>
            <ul className="space-y-2 text-xs">
              {CATEGORY_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="hover:text-white transition-colors duration-200 inline-block py-0.5 text-[#888]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Legal & Safety */}
          <div className="col-span-1 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Compliance
            </h4>
            <ul className="space-y-2 text-xs">
              {LEGAL_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="hover:text-white transition-colors duration-200 inline-block py-0.5 text-[#888]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 18+ Warning Banner / Legal Compliance Notice */}
        <div className="p-4 sm:p-5 rounded-lg bg-[#0e0e0e] border border-zinc-800/80 text-xs text-zinc-400">
          <div className="flex items-center gap-2 mb-2">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono tracking-wider bg-zinc-800 text-zinc-300 border border-zinc-700">
              18+
            </span>
            <span className="text-xs font-semibold text-zinc-300 tracking-wide uppercase">
              Adult Content &amp; Statutory Compliance Notice
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            This website contains sexually explicit material strictly intended for consenting adults aged 18 and older (or the applicable age of majority in your jurisdiction). All records required pursuant to{" "}
            <Link href="/2257" className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors">
              18 U.S.C. § 2257
            </Link>{" "}
            and related regulations are retained by the respective content owners and custodians. All persons depicted were 18 years of age or older at the time of creation. By accessing this site, you certify that you are of legal age and that viewing such content does not violate local laws. Review our{" "}
            <Link href="/terms" className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/age-verification" className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors">
              Age Verification Policy
            </Link>.
          </p>
        </div>

        {/* Bottom Bar: Copyright & Attribution */}
        <div className="pt-6 border-t border-[#1c1c1c] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#666]">
          <p className="text-center sm:text-left">
            © 2026 Desi Hot Pic. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 sm:gap-4 text-[11px]">
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <span>·</span>
            <Link href="/dmca" className="hover:text-white transition-colors">
              DMCA
            </Link>
            <span>·</span>
            <Link href="/2257" className="hover:text-white transition-colors">
              2257
            </Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <span>·</span>
            <Link href="/takedown" className="hover:text-white transition-colors">
              Removal
            </Link>
            <span>·</span>
            <Link href="/age-verification" className="hover:text-white transition-colors">
              18+ Consent
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
