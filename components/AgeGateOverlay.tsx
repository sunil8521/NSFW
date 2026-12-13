"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Loader2 } from "lucide-react";
import { confirmAgeVerificationAction } from "@/actions/age-gate";

export default function AgeGateOverlay({
  inline = false,
  redirectTo = "/",
}: {
  inline?: boolean;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (dismissed && !inline) return null;

  const handleConfirm = async () => {
    setConfirming(true);
    setErrorMsg(null);
    try {
      await confirmAgeVerificationAction();
      setDismissed(true);
      if (inline) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch {
      setErrorMsg("Could not confirm right now. Please try again.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      className={
        inline
          ? "flex items-center justify-center py-8 sm:py-16"
          : "fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      }
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#121212] border border-[#2a2a2a] p-6 space-y-4 shadow-2xl text-center">
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold tracking-wider uppercase">
          18+ Adults Only
        </span>

        <div className="space-y-1.5">
          <h2
            id="age-gate-title"
            className="text-lg font-bold text-white font-display"
          >
            Age Confirmation
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            This website contains adult content. Please confirm you are at least
            18 years old to enter.
          </p>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirming}
            className="w-full py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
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
            className="block w-full py-2 rounded-xl bg-[#191919] hover:bg-[#222] border border-[#2a2a2a] text-zinc-300 text-xs font-medium transition-colors"
          >
            Exit
          </a>
        </div>

        {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

        <p className="text-[11px] text-zinc-500">
          <Link href="/terms" className="hover:text-zinc-300 underline">
            Terms
          </Link>
          {" · "}
          <Link href="/2257" className="hover:text-zinc-300 underline">
            2257
          </Link>
        </p>
      </div>
    </div>
  );
}
