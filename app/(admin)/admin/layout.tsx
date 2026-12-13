import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { getSafeDisplayName } from "@/lib/alias-generator";
import AdminShell from "@/components/admin/AdminShell";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Panel",
  description: "Desi Hot Pic Content & Site Management",
  robots: { index: false, follow: false },
};

function AdminUserFallback() {
  return (
    <div className="flex items-center gap-3 animate-pulse">
      <div className="w-9 h-9 rounded-full bg-[#1a1a1a]" />
      <div className="space-y-1.5 flex-1">
        <div className="h-3 w-20 rounded bg-[#1a1a1a]" />
        <div className="h-2.5 w-16 rounded bg-[#151515]" />
      </div>
    </div>
  );
}

async function AdminUserFooter() {
  const session = await requireAdmin();
  const userName = getSafeDisplayName(session.user);

  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-full bg-accent/20 border border-accent/30 flex items-center justify-center text-accent text-sm font-bold">
        {userName ? userName[0].toUpperCase() : "A"}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white truncate">{userName}</p>
        <p className="text-[10px] text-zinc-400">Administrator</p>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminShell
      userFooter={
        <Suspense fallback={<AdminUserFallback />}>
          <AdminUserFooter />
        </Suspense>
      }
    >
      {children}
    </AdminShell>
  );
}
