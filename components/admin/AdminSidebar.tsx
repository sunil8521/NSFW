"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  adminStatsQuery,
  adminPaginatedPostsQuery,
  adminAuditLogsQuery,
  adminReportsQuery,
  adminUsersQuery,
  adminVideosQuery,
  adminImagesQuery,
} from "@/lib/queries/admin";
import {
  LayoutDashboard,
  Film,
  PlusCircle,
  Flag,
  Users,
  ExternalLink,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "All Posts", href: "/admin/posts", icon: Film },
  { name: "Upload Post", href: "/admin/posts/new", icon: PlusCircle },
  { name: "Moderation", href: "/admin/reports", icon: Flag },
  { name: "Users", href: "/admin/users", icon: Users },
];

export default function AdminSidebar({
  isOpen,
  setIsOpen,
  userFooter,
}: {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
  userFooter?: React.ReactNode;
}) {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  // Instant hover-prefetching for lightning-fast tab switching
  const handlePrefetch = (href: string) => {
    if (href === "/admin") {
      queryClient.prefetchQuery(adminStatsQuery);
      queryClient.prefetchQuery(adminPaginatedPostsQuery({ page: 1, pageSize: 6 }));
      queryClient.prefetchQuery(adminAuditLogsQuery);
    } else if (href === "/admin/posts") {
      queryClient.prefetchQuery(adminPaginatedPostsQuery({ page: 1, pageSize: 20 }));
    } else if (href === "/admin/reports") {
      queryClient.prefetchQuery(adminReportsQuery("open", 1));
    } else if (href === "/admin/users") {
      queryClient.prefetchQuery(adminUsersQuery({ page: 1, pageSize: 20 }));
    } else if (href === "/admin/posts/new") {
      queryClient.prefetchQuery(adminImagesQuery);
      queryClient.prefetchQuery(adminVideosQuery);
    }
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 bg-[#0d0d0d] border-r border-[#222] text-[#a3a3a3] flex flex-col transition-transform duration-300 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      {/* Brand Header with Desi Hot Pic Logo */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#1c1c1c]">
        <Link href="/admin" className="flex items-center gap-2.5">
          <div className="relative h-11 w-36">
            <Image
              src="/logo.png"
              alt="Desi Hot Pic"
              fill
              priority
              className="object-contain object-left"
            />
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-accent/20 text-accent border border-accent/30 tracking-wider shrink-0">
            ADMIN
          </span>
        </Link>
        <button
          onClick={() => setIsOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors outline-none focus:outline-none"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider font-mono">
          Administration
        </div>
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : item.href === "/admin/posts"
              ? pathname === "/admin/posts" ||
                (pathname.startsWith("/admin/posts/") && pathname !== "/admin/posts/new")
              : item.href === "/admin/posts/new"
              ? pathname === "/admin/posts/new"
              : pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsOpen(false)}
              onMouseEnter={() => handlePrefetch(item.href)}
              onFocus={() => handlePrefetch(item.href)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium border outline-none select-none transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/40 ${
                isActive
                  ? "bg-accent/15 text-accent border-accent/30 font-semibold shadow-sm"
                  : "text-zinc-400 border-transparent hover:text-white hover:bg-[#161616]"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "text-accent" : "text-zinc-500"}`} />
              <span>{item.name}</span>
            </Link>
          );
        })}

        <div className="pt-6 px-3 pb-2 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider font-mono">
          Public Site
        </div>
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-400 border border-transparent hover:text-white hover:bg-[#161616] transition-colors outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/40 group"
        >
          <span className="flex items-center gap-3">
            <ExternalLink className="w-4 h-4 text-zinc-500 group-hover:text-accent transition-colors" />
            <span>Open Public Site</span>
          </span>
        </Link>
      </nav>

      {/* Footer User Info */}
      <div className="p-4 border-t border-[#1c1c1c] bg-[#090909]">
        {userFooter}
      </div>
    </aside>
  );
}
