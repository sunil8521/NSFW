import { queryOptions } from "@tanstack/react-query";
import {
  getAdminStatsAction,
  getAdminPostsAction,
  getAdminVideosAction,
  getAdminImagesAction,
} from "@/actions/admin";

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
