"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { postCommentsQuery } from "@/lib/queries/interactions";
import { authClient } from "@/lib/auth-client";
import { formatDate } from "@/lib/utils";
import { FaComment, FaTrash, FaPaperPlane } from "react-icons/fa6";
import { FcGoogle } from "react-icons/fc";
import { addCommentAction, deleteCommentAction } from "@/actions/comments";
import type { CommentItem } from "@/lib/db";

interface CommentSectionProps {
  postId: string;
  initialComments?: CommentItem[];
}

export default function CommentSection({
  postId,
  initialComments = [],
}: CommentSectionProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();

  const [content, setContent] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: comments = initialComments } = useQuery({
    ...postCommentsQuery(postId),
    initialData: initialComments,
  });

  const addCommentMutation = useMutation({
    mutationFn: (text: string) => addCommentAction(postId, text),
    onMutate: async (text: string) => {
      await queryClient.cancelQueries({ queryKey: ["comments", postId] });
      const previousComments = queryClient.getQueryData<CommentItem[]>(["comments", postId]);

      const optimisticComment: CommentItem = {
        id: `optimistic_${Date.now()}`,
        postId,
        userId: session?.user?.id || "current_user",
        userName: session?.user?.name || "You",
        userImage: session?.user?.image || null,
        content: text,
        createdAt: new Date().toISOString(),
      };

      queryClient.setQueryData<CommentItem[]>(["comments", postId], (old = []) => [
        optimisticComment,
        ...old,
      ]);

      return { previousComments };
    },
    onError: (err: any, _, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(["comments", postId], context.previousComments);
      }
      setErrorMessage(err?.message || "Failed to post comment.");
    },
    onSuccess: (res) => {
      if (res.success) {
        setContent("");
      } else {
        setErrorMessage(res.error || "Failed to post comment.");
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", postId] });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => deleteCommentAction(commentId, postId),
    onMutate: async (commentId: string) => {
      await queryClient.cancelQueries({ queryKey: ["comments", postId] });
      const previousComments = queryClient.getQueryData<CommentItem[]>(["comments", postId]);

      queryClient.setQueryData<CommentItem[]>(["comments", postId], (old = []) =>
        old.filter((c) => c.id !== commentId)
      );

      return { previousComments };
    },
    onError: (err: any, _, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(["comments", postId], context.previousComments);
      }
      alert(err?.message || "Error deleting comment");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", postId] });
    },
  });

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    const text = content.trim();
    if (!text || addCommentMutation.isPending) return;
    setErrorMessage(null);
    addCommentMutation.mutate(text);
  };

  const handleDelete = (commentId: string) => {
    deleteCommentMutation.mutate(commentId);
  };

  return (
    <div className="space-y-6 pt-6 border-t border-[#262626]">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold uppercase tracking-wider text-white font-display flex items-center gap-2">
          <FaComment className="w-4 h-4 text-accent" />
          <span>Comments ({comments.length})</span>
        </h3>
      </div>

      {/* Comment Input or Simple Login Button */}
      {session?.user ? (
        <form onSubmit={handlePostComment} className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full overflow-hidden bg-[#222] shrink-0 border border-[#333]">
              {session.user.image ? (
                <Image
                  src={session.user.image}
                  alt={session.user.name || "User"}
                  width={32}
                  height={32}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-accent">
                  {(session.user.name || "U")[0].toUpperCase()}
                </div>
              )}
            </div>

            <div className="flex-1">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Leave a comment..."
                rows={3}
                className="w-full p-3 text-xs bg-[#141414] border border-[#2a2a2a] rounded-xl text-white placeholder:text-[#666] focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/40 resize-none transition-all"
              />
              {errorMessage && (
                <p className="mt-1 text-xs text-rose-400">{errorMessage}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={addCommentMutation.isPending || !content.trim()}
              className="px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              <FaPaperPlane className="w-3 h-3" />
              <span>
                {addCommentMutation.isPending ? "Posting..." : "Post Comment"}
              </span>
            </motion.button>
          </div>
        </form>
      ) : (
        <div className="p-4 rounded-xl bg-[#141414] border border-[#262626] flex items-center justify-between gap-4">
          <span className="text-xs text-[#a3a3a3]">
            Sign in to join the conversation
          </span>
          <Link
            href={`/sign-in?callbackUrl=${encodeURIComponent(pathname)}`}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-100 text-[#1f1f1f] text-xs font-semibold transition-all shrink-0"
          >
            <FcGoogle className="w-4 h-4 shrink-0" />
            <span>Sign In with Google</span>
          </Link>
        </div>
      )}

      {/* Comment List with Framer Motion AnimatePresence */}
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {comments.map((comment) => {
            const isAuthor = session?.user?.id === comment.userId;

            return (
              <motion.div
                key={comment.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="p-3.5 rounded-xl bg-[#141414] border border-[#222] space-y-2 group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full overflow-hidden bg-[#222] shrink-0 border border-[#333]">
                      {comment.userImage ? (
                        <Image
                          src={comment.userImage}
                          alt={comment.userName}
                          width={24}
                          height={24}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-accent">
                          {(comment.userName || "U")[0].toUpperCase()}
                        </div>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-white">
                      {comment.userName}
                    </span>
                    <span className="text-[10px] text-[#666]">
                      {formatDate(comment.createdAt)}
                    </span>
                  </div>

                  {isAuthor && (
                    <button
                      onClick={() => handleDelete(comment.id)}
                      className="p-1 text-[#666] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                      title="Delete comment"
                    >
                      <FaTrash className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#d4d4d4] leading-relaxed pl-8">
                  {comment.content}
                </p>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
