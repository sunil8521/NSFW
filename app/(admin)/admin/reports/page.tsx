import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/query-client";
import { adminReportsQuery } from "@/lib/queries/admin";
import AdminReportsClient from "@/components/admin/AdminReportsClient";
import { AdminPostsTableSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Moderation Queue — Desi Hot Pic Admin",
  description: "Review user reports, DMCA notices, and takedown tickets",
};

export default function AdminReportsPage() {
  return (
    <Suspense fallback={<AdminPostsTableSkeleton />}>
      <AdminReportsServer />
    </Suspense>
  );
}

async function AdminReportsServer() {
  await requireAdmin();
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(adminReportsQuery("open", 1));

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AdminReportsClient />
    </HydrationBoundary>
  );
}
