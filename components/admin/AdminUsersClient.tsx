"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminUsersQuery } from "@/lib/queries/admin";
import { updateUserModerationAction } from "@/actions/admin-users";
import { formatDate } from "@/lib/utils";
import {
  Users,
  Search,
  Shield,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";

const PAGE_SIZE = 20;

export default function AdminUsersClient({
  currentAdminId,
}: {
  currentAdminId: string;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banReasonById, setBanReasonById] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isFetching } = useQuery(
    adminUsersQuery({
      page,
      pageSize: PAGE_SIZE,
      query: debouncedSearch,
    }),
  );

  const users = data?.users || [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const currentPage = data?.currentPage ?? page;

  const handleUpdate = async (payload: {
    targetUserId: string;
    banned?: boolean;
    banReason?: string | null;
    roleU?: number;
  }) => {
    setBusyId(payload.targetUserId);
    setError(null);
    try {
      const res = await updateUserModerationAction(payload);
      if (!res.success) {
        setError(res.error || "Failed to update user");
        return;
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "stats"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "audit"] }),
      ]);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Users className="w-5 h-5 text-accent" />
            User Management
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            {total.toLocaleString()} registered accounts
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          {error}
        </div>
      )}

      <div className="p-4 rounded-2xl bg-[#121212] border border-[#222]">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search users by name or email..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#181818] border border-[#2b2b2b] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-[#121212] border border-[#222] overflow-hidden space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#222] text-zinc-500 uppercase tracking-wider font-mono text-[10px]">
                <th className="pb-3 pl-2">User</th>
                <th className="pb-3 px-3">Role</th>
                <th className="pb-3 px-3">Status</th>
                <th className="pb-3 px-3">Joined</th>
                <th className="pb-3 pr-2 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1c1c]">
              {users.map((user) => {
                const isSelf = user.id === currentAdminId;
                const isAdmin = user.u === 1;

                return (
                  <tr key={user.id} className="hover:bg-[#161616] transition-colors">
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-[#222] border border-[#333] shrink-0 flex items-center justify-center">
                          {user.image ? (
                            <Image
                              src={user.image}
                              alt={user.name}
                              width={32}
                              height={32}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-bold text-accent">
                              {(user.name || "U")[0].toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {user.name} {isSelf && <span className="text-[10px] text-zinc-500">(You)</span>}
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono truncate">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          isAdmin
                            ? "bg-accent/15 text-accent border border-accent/30"
                            : "bg-[#1c1c1c] text-zinc-300 border border-[#2b2b2b]"
                        }`}
                      >
                        {isAdmin ? "ADMIN" : "MEMBER"}
                      </span>
                    </td>

                    <td className="py-3.5 px-3">
                      {user.banned ? (
                        <div className="space-y-0.5">
                          <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-mono font-bold">
                            BANNED
                          </span>
                          {user.banReason && (
                            <p className="text-[10px] text-zinc-500 truncate max-w-[180px]">
                              {user.banReason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">
                          ACTIVE
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-zinc-400 text-[11px]">
                      {user.createdAt ? formatDate(user.createdAt) : "—"}
                    </td>

                    <td className="py-3.5 pr-2 text-right">
                      {!isSelf ? (
                        <div className="flex items-center justify-end gap-2 flex-wrap">
                          {!user.banned && (
                            <input
                              type="text"
                              value={banReasonById[user.id] || ""}
                              onChange={(e) =>
                                setBanReasonById((prev) => ({
                                  ...prev,
                                  [user.id]: e.target.value,
                                }))
                              }
                              placeholder="Ban reason..."
                              className="w-28 px-2 py-1 rounded bg-[#181818] border border-[#2a2a2a] text-[11px] text-white placeholder-zinc-600 focus:outline-none focus:border-accent"
                            />
                          )}

                          <button
                            type="button"
                            disabled={busyId === user.id}
                            onClick={() =>
                              handleUpdate({
                                targetUserId: user.id,
                                banned: !user.banned,
                                banReason: !user.banned
                                  ? banReasonById[user.id] || "Moderator ban"
                                  : null,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer disabled:opacity-50 ${
                              user.banned
                                ? "bg-emerald-600/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30"
                                : "bg-rose-600/20 border-rose-500/40 text-rose-300 hover:bg-rose-600/30"
                            }`}
                          >
                            {user.banned ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                Unban
                              </>
                            ) : (
                              <>
                                <Ban className="w-3 h-3" />
                                Ban
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={busyId === user.id}
                            onClick={() =>
                              handleUpdate({
                                targetUserId: user.id,
                                roleU: isAdmin ? 0 : 1,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1b1b1b] hover:bg-[#242424] border border-[#2c2c2c] text-[11px] text-zinc-300 cursor-pointer disabled:opacity-50"
                          >
                            <Shield className="w-3 h-3" />
                            {isAdmin ? "Revoke Admin" : "Make Admin"}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-zinc-600 font-mono">
                          Protected
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-zinc-500">
                    {isFetching ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Loading users...
                      </span>
                    ) : (
                      "No users matched your search."
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-[#1e1e1e] text-xs text-zinc-400">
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
    </div>
  );
}
