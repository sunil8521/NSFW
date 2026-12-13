import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/query-client";
import { adminUsersQuery } from "@/lib/queries/admin";
import AdminUsersClient from "@/components/admin/AdminUsersClient";
import { AdminPostsTableSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Users — Desi Hot Pic Admin",
  description: "Manage registered user accounts, roles, and moderation bans",
};

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminPostsTableSkeleton />}>
      <AdminUsersServer />
    </Suspense>
  );
}

async function AdminUsersServer() {
  const session = await requireAdmin();
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(adminUsersQuery({ page: 1, pageSize: 20 }));

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AdminUsersClient currentAdminId={session.user.id} />
    </HydrationBoundary>
  );
}
