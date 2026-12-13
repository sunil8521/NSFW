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

const PAGE_SIZE = 10;

export default function AdminPostsPage(props: PageProps<"/admin/posts">) {
  return (
    <Suspense fallback={<AdminPostsTableSkeleton />}>
      <AdminPostsContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function AdminPostsContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requireAdmin();
  const resolved = await searchParams;
  const rawQuery = typeof resolved?.q === "string" ? resolved.q.trim() : "";
  const rawCategory =
    typeof resolved?.category === "string" && resolved.category.trim()
      ? resolved.category.trim()
      : "all";
  const rawPage =
    typeof resolved?.page === "string" ? parseInt(resolved.page, 10) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    adminPaginatedPostsQuery({
      page,
      pageSize: PAGE_SIZE,
      query: rawQuery,
      category: rawCategory,
    }),
  );

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PostsTable
        initialQuery={rawQuery}
        initialCategory={rawCategory}
        initialPage={page}
      />
    </HydrationBoundary>
  );
}
