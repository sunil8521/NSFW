import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/query-client";
import { adminPaginatedPostsQuery } from "@/lib/queries/admin";
import PostsTable from "@/components/admin/PostsTable";
import { AdminPostsTableSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "All Posts — Desi Hot Pic Admin",
  description: "Manage and curate posts on Desi Hot Pic",
};

export default function AdminPostsPage() {
  return (
    <Suspense fallback={<AdminPostsTableSkeleton />}>
      <AdminPostsContent />
    </Suspense>
  );
}

async function AdminPostsContent() {
  await requireAdmin();
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    adminPaginatedPostsQuery({ page: 1, pageSize: 20 }),
  );

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PostsTable />
    </HydrationBoundary>
  );
}
