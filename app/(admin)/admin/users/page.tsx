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

const PAGE_SIZE = 10;

export default function AdminUsersPage(props: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<AdminPostsTableSkeleton />}>
      <AdminUsersServer searchParams={props.searchParams} />
    </Suspense>
  );
}

async function AdminUsersServer({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireAdmin();
  const resolved = await searchParams;
  const rawQuery = typeof resolved?.q === "string" ? resolved.q.trim() : "";
  const rawPage =
    typeof resolved?.page === "string" ? parseInt(resolved.page, 10) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    adminUsersQuery({ page, pageSize: PAGE_SIZE, query: rawQuery }),
  );

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AdminUsersClient
        currentAdminId={session.user.id}
        initialQuery={rawQuery}
        initialPage={page}
      />
    </HydrationBoundary>
  );
}
