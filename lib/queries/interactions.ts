import { queryOptions } from "@tanstack/react-query";
import { checkUserLikedAction } from "@/actions/likes";
import { checkIsSavedAction } from "@/actions/bookmarks";
import { getCommentsAction } from "@/actions/comments";

export const postLikeQuery = (postId: string) =>
  queryOptions({
    queryKey: ["likes", postId],
    queryFn: () => checkUserLikedAction(postId),
    staleTime: 60 * 1000,
  });

export const postSaveQuery = (postId: string) =>
  queryOptions({
    queryKey: ["bookmark", postId],
    queryFn: () => checkIsSavedAction(postId),
    staleTime: 60 * 1000,
  });

export const postCommentsQuery = (postId: string) =>
  queryOptions({
    queryKey: ["comments", postId],
    queryFn: () => getCommentsAction(postId),
    staleTime: 30 * 1000,
  });
