"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, AlertTriangle, Loader2 } from "lucide-react";
import { confirmAgeVerificationAction } from "@/actions/age-gate";

export default function AgeGateOverlay({ inline = false }: { inline?: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed && !inline) return null;

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await confirmAgeVerificationAction();
      setDismissed(true);
      if (inline) {
        router.push("/");
      }
      router.refresh();
    } finally {
      setConfirming(false);
    }
  };

  if (inline) {
    return (
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={confirming}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
        >
          {confirming ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ShieldCheck className="w-4 h-4" />
          )}
          <span>I am 18 or Older — Confirm &amp; Enter</span>
        </button>

        <a
          href="https://www.google.com"
          rel="noopener noreferrer"
          className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#1a1a1a] hover:bg-[#222] border border-[#2c2c2c] text-zinc-300 text-xs sm:text-sm font-medium transition-colors"
        >
          Leave Website
        </a>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#121212] border border-[#2b2b2b] p-6 sm:p-8 space-y-5 shadow-2xl text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-semibold uppercase tracking-wider">
            Adults Only (18+)
          </span>
          <h2
            id="age-gate-title"
            className="text-xl font-extrabold text-white font-display"
          >
            Age Verification Required
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
            This website contains adult photos and videos. By entering, you
            confirm that you are at least <strong>18 years old</strong> (or the
            legal age of majority in your region) and consent to viewing adult
            content.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirming}
            className="w-full py-3 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {confirming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>I am 18 or Older — Enter</span>
          </button>

          <a
            href="https://www.google.com"
            rel="noopener noreferrer"
            className="block w-full py-2.5 rounded-xl bg-[#1a1a1a] hover:bg-[#222] border border-[#2c2c2c] text-zinc-300 text-xs font-medium transition-colors"
          >
            I am Under 18 — Exit
          </a>
        </div>

        <p className="text-[11px] text-zinc-500">
          See our{" "}
          <Link href="/terms" className="text-zinc-400 hover:text-white underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link
            href="/2257"
            className="text-zinc-400 hover:text-white underline"
          >
            18 U.S.C. § 2257
          </Link>{" "}
          statement.
        </p>
      </div>
    </div>
  );
}
