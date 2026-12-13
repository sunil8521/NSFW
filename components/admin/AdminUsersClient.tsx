"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminUsersQuery } from "@/lib/queries/admin";
import { updateUserModerationAction } from "@/actions/admin-users";
import { formatDate } from "@/lib/utils";
import AdminPaginationBar from "./AdminPaginationBar";
import {
  Users,
  Search,
  Shield,
  Ban,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react";

const PAGE_SIZE = 10;

export default function AdminUsersClient({
  currentAdminId,
  initialQuery = "",
  initialPage = 1,
}: {
  currentAdminId: string;
  initialQuery?: string;
  initialPage?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const urlQuery = searchParams.get("q") ?? initialQuery;
  const rawUrlPage = parseInt(searchParams.get("page") ?? String(initialPage), 10);
  const urlPage = Number.isFinite(rawUrlPage) && rawUrlPage > 0 ? rawUrlPage : 1;

  const [searchInput, setSearchInput] = useState(urlQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(urlQuery);
  const [page, setPage] = useState(urlPage);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmBanId, setConfirmBanId] = useState<string | null>(null);
  const [banReason, setBanReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const isFirstDebounceRef = useRef(true);

  const syncUrlParams = useCallback(
    (nextQ: string, nextPage: number) => {
      const params = new URLSearchParams();
      if (nextQ) params.set("q", nextQ);
      if (nextPage > 1) params.set("page", String(nextPage));
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  useEffect(() => {
    if (isFirstDebounceRef.current) {
      isFirstDebounceRef.current = false;
      return;
    }

    const trimmed = searchInput.trim();
    const t = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
      syncUrlParams(trimmed, 1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput, syncUrlParams]);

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

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    syncUrlParams(debouncedSearch, nextPage);
  };

  const handleUpdate = async (
    payload: {
      targetUserId: string;
      banned?: boolean;
      banReason?: string | null;
      roleU?: number;
    },
    successMsg: string,
  ) => {
    setBusyId(payload.targetUserId);
    setError(null);
    setNotice(null);
    try {
      const res = await updateUserModerationAction(payload);
      if (!res.success) {
        setError(res.error || "Failed to update user");
        return;
      }
      setConfirmBanId(null);
      setBanReason("");
      setNotice(successMsg);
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
            {total.toLocaleString()} registered account{total === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
          {notice}
        </div>
      )}

      {/* Server-side Search (?q=) */}
      <div className="p-4 rounded-2xl bg-[#121212] border border-[#222]">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search users from server by name or email..."
            className="w-full pl-9 pr-16 py-2 rounded-xl bg-[#181818] border border-[#2b2b2b] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {isFetching && <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400" />}
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Clear user search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-2xl bg-[#121212] border border-[#222] space-y-4">
        {/* Mobile & Tablet Cards (< lg) — all controls always on screen */}
        <div className="space-y-3 lg:hidden">
          {users.map((user) => {
            const isSelf = user.id === currentAdminId;
            const isAdmin = user.u === 1;
            const isConfirmingBan = confirmBanId === user.id;

            return (
              <div
                key={user.id}
                className="p-4 rounded-xl bg-[#161616] border border-[#262626] space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full overflow-hidden bg-[#222] border border-[#333] shrink-0 flex items-center justify-center">
                      <span className="text-xs font-bold text-accent">
                        {(user.name || "A")[0].toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {user.name}{" "}
                        {isSelf && (
                          <span className="text-[10px] text-zinc-400">(You)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono truncate">
                        {user.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        isAdmin
                          ? "bg-accent/15 text-accent border border-accent/30"
                          : "bg-[#1c1c1c] text-zinc-300 border border-[#2b2b2b]"
                      }`}
                    >
                      {isAdmin ? "ADMIN" : "MEMBER"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        user.banned
                          ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                          : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      }`}
                    >
                      {user.banned ? "BANNED" : "ACTIVE"}
                    </span>
                  </div>
                </div>

                {user.banned && user.banReason && (
                  <p className="text-[11px] text-rose-300/90">
                    Ban reason: {user.banReason}
                  </p>
                )}

                {!isSelf ? (
                  <div className="space-y-2 pt-2 border-t border-[#222]">
                    {isConfirmingBan ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={banReason}
                          onChange={(e) => setBanReason(e.target.value)}
                          placeholder="Reason for ban (optional)..."
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-[#111] border border-[#333] text-xs text-white focus:outline-none focus:border-rose-500"
                        />
                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() =>
                            handleUpdate(
                              {
                                targetUserId: user.id,
                                banned: true,
                                banReason: banReason.trim() || "Moderator ban",
                              },
                              `${user.email} has been banned and signed out.`,
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Confirm Ban
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmBanId(null);
                            setBanReason("");
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#222] text-zinc-300 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() => {
                            if (user.banned) {
                              handleUpdate(
                                { targetUserId: user.id, banned: false, banReason: null },
                                `${user.email} has been unbanned.`,
                              );
                            } else {
                              setConfirmBanId(user.id);
                              setBanReason("");
                            }
                          }}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                            user.banned
                              ? "bg-emerald-600/20 border-emerald-500/40 text-emerald-300"
                              : "bg-rose-600/20 border-rose-500/40 text-rose-300"
                          }`}
                        >
                          {user.banned ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Unban
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              Ban User
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() =>
                            handleUpdate(
                              { targetUserId: user.id, roleU: isAdmin ? 0 : 1 },
                              `${user.email} is now ${isAdmin ? "a member" : "an admin"}.`,
                            )
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1d1d1d] hover:bg-[#262626] border border-[#2f2f2f] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-50"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          {isAdmin ? "Revoke Admin" : "Make Admin"}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500 font-mono pt-1 border-t border-[#222]">
                    Signed-in Admin (Protected)
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop Table (lg+) — fits cleanly within container without hiding controls */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs table-fixed">
            <thead>
              <tr className="border-b border-[#222] text-zinc-500 uppercase tracking-wider font-mono text-[10px]">
                <th className="pb-3 pl-2 w-[34%]">User</th>
                <th className="pb-3 px-2 w-[12%]">Role</th>
                <th className="pb-3 px-2 w-[15%]">Status</th>
                <th className="pb-3 px-2 w-[13%]">Joined</th>
                <th className="pb-3 pr-2 text-right w-[26%]">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1c1c]">
              {users.map((user) => {
                const isSelf = user.id === currentAdminId;
                const isAdmin = user.u === 1;
                const isConfirmingBan = confirmBanId === user.id;

                return (
                  <tr key={user.id} className="hover:bg-[#161616] transition-colors">
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-[#222] border border-[#333] shrink-0 flex items-center justify-center">
                          <span className="text-xs font-bold text-accent">
                            {(user.name || "A")[0].toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {user.name}{" "}
                            {isSelf && (
                              <span className="text-[10px] text-zinc-400">(You)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono truncate">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-2">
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

                    <td className="py-3.5 px-2">
                      {user.banned ? (
                        <div className="space-y-0.5">
                          <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-mono font-bold">
                            BANNED
                          </span>
                          {user.banReason && (
                            <p className="text-[10px] text-zinc-500 truncate">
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

                    <td className="py-3.5 px-2 text-zinc-400 text-[11px]">
                      {user.createdAt ? formatDate(user.createdAt) : "—"}
                    </td>

                    <td className="py-3.5 pr-2 text-right">
                      {!isSelf ? (
                        isConfirmingBan ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <input
                              type="text"
                              value={banReason}
                              onChange={(e) => setBanReason(e.target.value)}
                              placeholder="Reason..."
                              className="w-28 px-2 py-1 rounded bg-[#181818] border border-[#333] text-[11px] text-white focus:outline-none focus:border-rose-500"
                            />
                            <button
                              type="button"
                              disabled={busyId === user.id}
                              onClick={() =>
                                handleUpdate(
                                  {
                                    targetUserId: user.id,
                                    banned: true,
                                    banReason: banReason.trim() || "Moderator ban",
                                  },
                                  `${user.email} has been banned and signed out.`,
                                )
                              }
                              className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmBanId(null);
                                setBanReason("");
                              }}
                              className="px-2 py-1 rounded bg-[#222] text-zinc-300 text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === user.id}
                              onClick={() => {
                                if (user.banned) {
                                  handleUpdate(
                                    { targetUserId: user.id, banned: false, banReason: null },
                                    `${user.email} has been unbanned.`,
                                  );
                                } else {
                                  setConfirmBanId(user.id);
                                  setBanReason("");
                                }
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer disabled:opacity-50 whitespace-nowrap ${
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
                                handleUpdate(
                                  { targetUserId: user.id, roleU: isAdmin ? 0 : 1 },
                                  `${user.email} is now ${isAdmin ? "a member" : "an admin"}.`,
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1b1b1b] hover:bg-[#242424] border border-[#2c2c2c] text-[11px] text-zinc-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              <Shield className="w-3 h-3" />
                              {isAdmin ? "Revoke Admin" : "Make Admin"}
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-[11px] text-zinc-500 font-mono">
                          Protected (Current Admin)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {users.length === 0 && (
          <div className="py-10 text-center text-xs text-zinc-500">
            {isFetching ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching users on server...
              </span>
            ) : (
              "No users matched your search."
            )}
          </div>
        )}

        <AdminPaginationBar
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={total}
          pageSize={PAGE_SIZE}
          itemLabel="users"
          isFetching={isFetching}
          onPageChange={handlePageChange}
        />
      </div>
    </div>
  );
}
