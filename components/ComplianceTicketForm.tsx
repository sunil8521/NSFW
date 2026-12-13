"use client";

import { useState } from "react";
import { Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { submitReportAction } from "@/actions/reports";

export default function ComplianceTicketForm({
  targetType,
}: {
  targetType: "dmca" | "takedown";
}) {
  const [contactEmail, setContactEmail] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [reason, setReason] = useState(
    targetType === "dmca"
      ? "Copyright Infringement (DMCA)"
      : "Personal Content Removal / Takedown",
  );
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittedMsg(null);

    if (!contactEmail.trim() || !targetUrl.trim() || !details.trim()) {
      setErrorMsg("Please fill out your email, target URL, and request details.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitReportAction({
        targetType,
        contactEmail: contactEmail.trim(),
        targetUrl: targetUrl.trim(),
        reason: reason.trim(),
        details: details.trim(),
      });

      if (!res.success) {
        setErrorMsg(res.error || "Could not submit ticket.");
        return;
      }

      setSubmittedMsg(
        "Your request has been logged into our moderation queue for review.",
      );
      setTargetUrl("");
      setDetails("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-5 rounded-xl bg-[#181818] border border-[#2c2c2c] space-y-4"
    >
      <h2 className="text-sm font-bold text-white">
        {targetType === "dmca"
          ? "Submit Online DMCA Notice"
          : "Submit Online Removal Ticket"}
      </h2>

      {submittedMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{submittedMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-zinc-400">Your Email *</label>
          <input
            type="email"
            required
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full px-3 py-2 rounded-lg bg-[#111] border border-[#2b2b2b] text-xs text-white focus:outline-none focus:border-accent"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-zinc-400">Direct Content URL *</label>
          <input
            type="url"
            required
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://desihotpic.com/post/..."
            className="w-full px-3 py-2 rounded-lg bg-[#111] border border-[#2b2b2b] text-xs text-white focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs text-zinc-400">Request Reason *</label>
        <input
          type="text"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={120}
          className="w-full px-3 py-2 rounded-lg bg-[#111] border border-[#2b2b2b] text-xs text-white focus:outline-none focus:border-accent"
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs text-zinc-400">
          Verification / Statement Details *
        </label>
        <textarea
          required
          rows={3}
          maxLength={1500}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Provide identification, ownership proof, or explanation..."
          className="w-full px-3 py-2 rounded-lg bg-[#111] border border-[#2b2b2b] text-xs text-white focus:outline-none focus:border-accent resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
      >
        {submitting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Send className="w-3.5 h-3.5" />
        )}
        <span>{submitting ? "Submitting..." : "Submit Ticket"}</span>
      </button>
    </form>
  );
}
