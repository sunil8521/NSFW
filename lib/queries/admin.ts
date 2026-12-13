import { queryOptions } from "@tanstack/react-query";
import {
  getAdminStatsAction,
  getAdminPostsAction,
  getPaginatedAdminPostsAction,
  getRecentAuditLogsAction,
  getAdminVideosAction,
  getAdminImagesAction,
} from "@/actions/admin";
import { getAdminReportsAction } from "@/actions/reports";
import { getAdminUsersAction } from "@/actions/admin-users";

export const adminStatsQuery = queryOptions({
  queryKey: ["admin", "stats"],
  queryFn: () => getAdminStatsAction(),
  staleTime: 30 * 1000,
  refetchInterval: 60 * 1000,
});

export const adminPostsQuery = queryOptions({
  queryKey: ["admin", "posts"],
  queryFn: () => getAdminPostsAction(),
  staleTime: 60 * 1000,
});

export const adminPaginatedPostsQuery = (params: {
  page?: number;
  pageSize?: number;
  query?: string;
  category?: string;
} = {}) =>
  queryOptions({
    queryKey: [
      "admin",
      "posts-page",
      params.page ?? 1,
      params.pageSize ?? 20,
      params.query ?? "",
      params.category ?? "all",
    ],
    queryFn: () => getPaginatedAdminPostsAction(params),
    staleTime: 30 * 1000,
  });

export const adminAuditLogsQuery = queryOptions({
  queryKey: ["admin", "audit"],
  queryFn: () => getRecentAuditLogsAction(12),
  staleTime: 30 * 1000,
});

export const adminReportsQuery = (
  status: "open" | "resolved" | "dismissed" | "all" = "open",
  page = 1,
) =>
  queryOptions({
    queryKey: ["admin", "reports", status, page],
    queryFn: () => getAdminReportsAction(status, page),
    staleTime: 20 * 1000,
  });

export const adminUsersQuery = (params: {
  page?: number;
  pageSize?: number;
  query?: string;
} = {}) =>
  queryOptions({
    queryKey: [
      "admin",
      "users",
      params.page ?? 1,
      params.pageSize ?? 20,
      params.query ?? "",
    ],
    queryFn: () => getAdminUsersAction(params),
    staleTime: 30 * 1000,
  });

export const adminVideosQuery = queryOptions({
  queryKey: ["admin", "videos"],
  queryFn: () => getAdminVideosAction(),
  staleTime: 60 * 1000,
});

export const adminImagesQuery = queryOptions({
  queryKey: ["admin", "images"],
  queryFn: () => getAdminImagesAction(),
  staleTime: 60 * 1000,
});
