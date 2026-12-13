import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/query-client";
import { adminStatsQuery, adminPostsQuery } from "@/lib/queries/admin";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";
import { AdminDashboardSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Dashboard — Desi Hot Pic",
  description: "Live MongoDB Atlas management metrics and recent uploads",
};

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardServer />
    </Suspense>
  );
}

async function AdminDashboardServer() {
  const session = await requireAdmin();
  const queryClient = getQueryClient();

  // Prefetch both queries on the server in parallel
  await Promise.all([
    queryClient.prefetchQuery(adminStatsQuery),
    queryClient.prefetchQuery(adminPostsQuery),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AdminDashboardClient session={session} />
    </HydrationBoundary>
  );
}
