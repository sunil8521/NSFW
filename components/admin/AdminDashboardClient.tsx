"use client";

import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import {
  adminStatsQuery,
  adminPaginatedPostsQuery,
  adminAuditLogsQuery,
} from "@/lib/queries/admin";
import { getSafeImageUrl } from "@/lib/utils";
import {
  Film,
  Eye,
  Play,
  Heart,
  MessageSquare,
  Users,
  Flag,
  Plus,
  ArrowUpRight,
  TrendingUp,
  History,
} from "lucide-react";
import type { AuthSession } from "@/lib/auth/dal";
import { formatViews, formatDate } from "@/lib/utils";

export default function AdminDashboardClient({
  session,
}: {
  session: AuthSession;
}) {
  const { data: stats } = useQuery(adminStatsQuery);
  const { data: recentPage } = useQuery(
    adminPaginatedPostsQuery({ page: 1, pageSize: 6 }),
  );
  const { data: auditLogs = [] } = useQuery(adminAuditLogsQuery);
  const recentPosts = recentPage?.posts || [];

  const statCards = [
    {
      label: "Total Posts",
      value: (stats?.totalPosts ?? 0).toLocaleString(),
      icon: Film,
      color: "text-blue-400",
      bgColor: "bg-blue-500/10",
      borderColor: "border-blue-500/20",
    },
    {
      label: "Total Views",
      value: formatViews(stats?.totalViews ?? 0),
      sub: `24h: ${formatViews(stats?.viewsToday ?? 0)} · 7d: ${formatViews(stats?.views7d ?? 0)} · 30d: ${formatViews(stats?.views30d ?? 0)}`,
      icon: Eye,
      color: "text-indigo-400",
      bgColor: "bg-indigo-500/10",
      borderColor: "border-indigo-500/20",
    },
    {
      label: "Video Plays",
      value: formatViews(stats?.totalPlays ?? 0),
      sub: `24h: ${formatViews(stats?.playsToday ?? 0)} · 7d: ${formatViews(stats?.plays7d ?? 0)}`,
      icon: Play,
      color: "text-cyan-400",
      bgColor: "bg-cyan-500/10",
      borderColor: "border-cyan-500/20",
    },
    {
      label: "Open Reports",
      value: (stats?.openReports ?? 0).toLocaleString(),
      href: "/admin/reports",
      icon: Flag,
      color: (stats?.openReports ?? 0) > 0 ? "text-rose-400" : "text-zinc-400",
      bgColor: (stats?.openReports ?? 0) > 0 ? "bg-rose-500/15" : "bg-zinc-500/10",
      borderColor:
        (stats?.openReports ?? 0) > 0 ? "border-rose-500/35" : "border-zinc-500/20",
    },
    {
      label: "Total Likes",
      value: (stats?.totalLikes ?? 0).toLocaleString(),
      icon: Heart,
      color: "text-rose-400",
      bgColor: "bg-rose-500/10",
      borderColor: "border-rose-500/20",
    },
    {
      label: "Total Comments",
      value: (stats?.totalComments ?? 0).toLocaleString(),
      icon: MessageSquare,
      color: "text-amber-400",
      bgColor: "bg-amber-500/10",
      borderColor: "border-amber-500/20",
    },
    {
      label: "Active Users",
      value: (stats?.totalUsers ?? 0).toLocaleString(),
      href: "/admin/users",
      icon: Users,
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/10",
      borderColor: "border-emerald-500/20",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Top Welcome Banner */}
      <div className="p-6 rounded-2xl bg-linear-to-r from-[#141414] via-[#111] to-[#141414] border border-[#222] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-accent/20 text-accent border border-accent/30 font-semibold">
              Admin Panel
            </span>
            <span className="text-xs text-zinc-500">Live MongoDB Atlas</span>
          </div>
          <h1 className="text-2xl font-bold text-white font-display">
            Welcome back, {session.user.name || "Administrator"}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Manage links, monitor real-time post views, one-way likes, and bookmarks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/posts/new"
            className="flex items-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-xl shadow-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Upload New Post</span>
          </Link>
          <Link
            href="/admin/posts"
            className="flex items-center gap-2 px-4 py-2.5 bg-[#1a1a1a] hover:bg-[#222] border border-[#2e2e2e] text-zinc-300 text-xs font-semibold rounded-xl transition-colors"
          >
            <span>Manage All Posts</span>
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          const cardBody = (
            <div
              className={`p-4 rounded-2xl bg-[#111] border ${card.borderColor} space-y-2.5 h-full transition-colors ${
                card.href ? "hover:bg-[#151515]" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400 font-medium truncate">
                  {card.label}
                </span>
                <div
                  className={`w-7 h-7 rounded-lg ${card.bgColor} flex items-center justify-center shrink-0`}
                >
                  <Icon className={`w-3.5 h-3.5 ${card.color}`} />
                </div>
              </div>
              <div className="text-xl font-bold text-white font-display tracking-tight">
                {card.value}
              </div>
              {card.sub && (
                <p className="text-[10px] font-mono text-zinc-500 truncate">
                  {card.sub}
                </p>
              )}
            </div>
          );

          return card.href ? (
            <Link key={card.label} href={card.href} className="block">
              {cardBody}
            </Link>
          ) : (
            <div key={card.label}>{cardBody}</div>
          );
        })}
      </div>

      {/* Recent Posts Section */}
      <div className="p-6 rounded-2xl bg-[#111] border border-[#222] space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider font-display">
              Recently Added Posts
            </h2>
          </div>
          <Link
            href="/admin/posts"
            className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
          >
            <span>View All Posts</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#222] text-zinc-500 uppercase tracking-wider font-mono text-[10px]">
                <th className="pb-3 pl-2">Post</th>
                <th className="pb-3 px-3">Category</th>
                <th className="pb-3 px-3">Views</th>
                <th className="pb-3 px-3">Likes</th>
                <th className="pb-3 px-3">Date</th>
                <th className="pb-3 pr-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1c1c]">
              {recentPosts.map((post) => (
                <tr key={post.id} className="hover:bg-[#161616] transition-colors group">
                  <td className="py-3 pl-2">
                    <div className="flex items-center gap-3">
                      <div className="relative w-12 h-9 rounded-lg overflow-hidden bg-black/40 border border-[#282828] shrink-0 flex items-center justify-center">
                        {post.thumbnailUrl || post.images?.[0] ? (
                          <Image
                            src={getSafeImageUrl(post.thumbnailUrl || post.images[0], true)}
                            alt={post.title}
                            fill
                            unoptimized
                            referrerPolicy="no-referrer"
                            className="object-cover"
                          />
                        ) : (
                          <Film className="w-3.5 h-3.5 text-zinc-500" />
                        )}
                      </div>
                      <div className="min-w-0 max-w-xs">
                        <Link
                          href={`/post/${post.id}`}
                          target="_blank"
                          className="font-medium text-white hover:text-accent truncate block group-hover:underline"
                        >
                          {post.title}
                        </Link>
                        <span className="text-[10px] text-zinc-500 block truncate">
                          by {post.uploader}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 capitalize">
                    <span className="px-2 py-0.5 rounded-md bg-[#1c1c1c] text-zinc-300 border border-[#2b2b2b] text-[11px]">
                      {post.category}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-zinc-300">
                    {formatViews(post.stats.views)}
                  </td>
                  <td className="py-3 px-3 font-mono text-rose-400">
                    {post.stats.likes}
                  </td>
                  <td className="py-3 px-3 text-zinc-400 text-[11px]">
                    {formatDate(post.uploadDate)}
                  </td>
                  <td className="py-3 pr-2 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/posts/${post.id}/edit`}
                        className="px-2.5 py-1 rounded-lg bg-[#1f1f1f] hover:bg-[#282828] text-zinc-300 text-[11px] font-medium transition-colors"
                      >
                        Edit
                      </Link>
                      <Link
                        href={`/post/${post.id}`}
                        target="_blank"
                        className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-[#1f1f1f] transition-colors"
                        title="View Live"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {recentPosts.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500">
                    No posts available yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Activity */}
      <div className="p-6 rounded-2xl bg-[#111] border border-[#222] space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider font-display">
            Recent Admin Activity
          </h2>
        </div>
        <div className="divide-y divide-[#1b1b1b] text-xs">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-[#1b1b1b] border border-[#2a2a2a] text-[10px] font-mono text-zinc-300 shrink-0">
                  {log.action}
                </span>
                <span className="text-zinc-300 truncate">{log.summary}</span>
              </div>
              <span className="text-[11px] text-zinc-500 font-mono shrink-0">
                {log.actorEmail} · {formatDate(log.createdAt)}
              </span>
            </div>
          ))}
          {auditLogs.length === 0 && (
            <p className="py-4 text-center text-zinc-500">
              No administrative actions logged yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
