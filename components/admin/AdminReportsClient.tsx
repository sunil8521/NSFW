"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminReportsQuery } from "@/lib/queries/admin";
import { resolveAdminReportAction } from "@/actions/reports";
import { formatDate } from "@/lib/utils";
import {
  Flag,
  CheckCircle2,
  XCircle,
  Trash2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";

type StatusTab = "open" | "resolved" | "dismissed" | "all";

export default function AdminReportsClient() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<StatusTab>("open");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const { data, isFetching } = useQuery(adminReportsQuery(statusFilter, page));
  const reports = data?.reports || [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const currentPage = data?.currentPage ?? page;

  const handleResolve = async (
    reportId: string,
    nextStatus: "resolved" | "dismissed",
    deleteTarget = false,
  ) => {
    setBusyId(reportId);
    setError(null);
    try {
      await resolveAdminReportAction({
        reportId,
        nextStatus,
        adminNotes: notesById[reportId],
        deleteTarget,
      });
      setConfirmDeleteId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "reports"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "stats"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "audit"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "posts-page"] }),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process report");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Flag className="w-5 h-5 text-accent" />
            Moderation Queue
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            {total.toLocaleString()} {statusFilter} reports &amp; compliance tickets
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#121212] p-1 rounded-xl border border-[#222]">
          {(["open", "resolved", "dismissed", "all"] as StatusTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setStatusFilter(tab);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                statusFilter === tab
                  ? "bg-accent text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {reports.map((rep) => {
          const isOpen = rep.status === "open";
          const canDeleteTarget =
            (rep.targetType === "post" && Boolean(rep.postId)) ||
            (rep.targetType === "comment" && Boolean(rep.commentId));

          return (
            <div
              key={rep.id}
              className="p-5 rounded-2xl bg-[#111] border border-[#222] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-accent/15 text-accent border border-accent/30 text-[10px] font-mono uppercase font-bold">
                    {rep.targetType}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold ${
                      isOpen
                        ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        : rep.status === "resolved"
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-zinc-500/15 text-zinc-400 border border-zinc-500/30"
                    }`}
                  >
                    {rep.status}
                  </span>
                  <span className="text-sm font-semibold text-white">
                    {rep.reason}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-zinc-500">
                  {formatDate(rep.createdAt)}
                </span>
              </div>

              <div className="text-xs text-zinc-300 space-y-1.5">
                {rep.postTitle && rep.postId && (
                  <p>
                    <span className="text-zinc-500">Post:</span>{" "}
                    <Link
                      href={`/post/${rep.postId}`}
                      target="_blank"
                      className="text-accent hover:underline inline-flex items-center gap-1"
                    >
                      {rep.postTitle}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </p>
                )}
                {rep.commentContent && (
                  <p className="p-2.5 rounded-lg bg-[#181818] border border-[#262626] text-zinc-300">
                    <span className="text-zinc-500">Comment:</span> &ldquo;{rep.commentContent}&rdquo;
                  </p>
                )}
                {rep.targetUrl && (
                  <p className="break-all">
                    <span className="text-zinc-500">Target URL:</span>{" "}
                    <span className="font-mono text-zinc-200">{rep.targetUrl}</span>
                  </p>
                )}
                {rep.contactEmail && (
                  <p>
                    <span className="text-zinc-500">Contact Email:</span>{" "}
                    <span className="font-mono text-zinc-200">{rep.contactEmail}</span>
                  </p>
                )}
                {rep.reporterName && (
                  <p>
                    <span className="text-zinc-500">Reporter:</span> {rep.reporterName}
                  </p>
                )}
                {rep.details && (
                  <p className="text-zinc-400 whitespace-pre-wrap">{rep.details}</p>
                )}
                {rep.adminNotes && (
                  <p className="text-emerald-300 text-[11px]">
                    Admin notes: {rep.adminNotes}
                  </p>
                )}
              </div>

              {isOpen && (
                <div className="pt-2 border-t border-[#1e1e1e] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <input
                    type="text"
                    value={notesById[rep.id] || ""}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                    placeholder="Optional moderation notes..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#171717] border border-[#2a2a2a] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent"
                  />

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => handleResolve(rep.id, "dismissed", false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1b1b1b] hover:bg-[#242424] border border-[#2e2e2e] text-xs text-zinc-300 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Dismiss
                    </button>

                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => handleResolve(rep.id, "resolved", false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-300 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Resolve
                    </button>

                    {canDeleteTarget &&
                      (confirmDeleteId === rep.id ? (
                        <div className="flex items-center gap-1 bg-rose-500/15 border border-rose-500/40 rounded-lg px-2 py-1">
                          <button
                            type="button"
                            disabled={busyId === rep.id}
                            onClick={() => handleResolve(rep.id, "resolved", true)}
                            className="text-[11px] font-bold text-rose-300 hover:text-white cursor-pointer"
                          >
                            Confirm Delete Target
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[11px] text-zinc-400 hover:text-white pl-1 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === rep.id}
                          onClick={() => setConfirmDeleteId(rep.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-semibold text-rose-300 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Target
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {reports.length === 0 && (
          <div className="p-10 rounded-2xl bg-[#111] border border-[#222] text-center text-xs text-zinc-500">
            {isFetching ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading reports...
              </span>
            ) : (
              `No ${statusFilter} reports found.`
            )}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1 || isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1a1a1a] hover:bg-[#222] border border-[#2a2a2a] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages || isFetching}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1a1a1a] hover:bg-[#222] border border-[#2a2a2a] disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
