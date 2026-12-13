"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { authClient } from "@/lib/auth-client";
import { FaArrowLeft } from "react-icons/fa6";
import { FcGoogle } from "react-icons/fc";
import { Loader2 } from "lucide-react";

function SignUpContent() {
  const searchParams = useSearchParams();
  const rawCallback = searchParams.get("callbackUrl") || "/";
  const callbackUrl =
    rawCallback.startsWith("/sign-in") || rawCallback.startsWith("/sign-up")
      ? "/"
      : rawCallback;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignUp = async () => {
    try {
      setLoading(true);
      setError(null);
      await authClient.signIn.social({
        provider: "google",
        callbackURL: callbackUrl,
      });
    } catch (err: any) {
      setError(err?.message || "Failed to initiate Google sign-up. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-sm"
      >
        {/* Minimal Back Button */}
        <div className="mb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-200 transition-colors"
          >
            <FaArrowLeft className="w-3 h-3" />
            <span>Back</span>
          </Link>
        </div>

        {/* Minimal Stealth Card — No Logos, No Site Branding */}
        <div className="rounded-2xl bg-[#121212] border border-[#242424] p-6 sm:p-7 shadow-2xl space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-lg font-bold text-white tracking-tight">
              Create Account
            </h1>
            <p className="text-xs text-zinc-400">
              Continue with your Google account
            </p>
          </div>

          {/* Error Notice */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs text-center">
              {error}
            </div>
          )}

          {/* Clean Minimal Google Button */}
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={handleGoogleSignUp}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all shadow-md shadow-white/5 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 text-zinc-700 animate-spin" />
            ) : (
              <FcGoogle className="w-4 h-4 shrink-0" />
            )}
            <span>{loading ? "Connecting..." : "Continue with Google"}</span>
          </motion.button>

          {/* Minimal Discreet Footer */}
          <div className="pt-2 border-t border-[#1e1e1e] text-center text-[11px] text-zinc-500">
            Secure registration &bull; 18+ only
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-7 h-7 text-accent animate-spin" />
        </div>
      }
    >
      <SignUpContent />
    </Suspense>
  );
}
