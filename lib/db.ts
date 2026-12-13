import mongoose, { Types, type ClientSession } from "mongoose";
import type { Post } from "@/types/post";
import { connectMongoose } from "./mongoose";
import {
  shouldCountMetricWithinWindow,
  SIX_HOURS_MS,
  VALID_REPORT_RESOLUTION_STATUSES,
} from "./validation";
import {
  AdminAuditLogModel,
  CommentModel,
  DailyMetricModel,
  LikeModel,
  PostModel,
  PostViewModel,
  ReportModel,
  SavedPostModel,
  UploadedImageModel,
  UploadedVideoModel,
  UserModel,
  type CommentDocument,
  type PostDocument,
  type PostMetricKind,
  type ReportDocument,
  type ReportStatus,
  type ReportTargetType,
  type UploadedImageDocument,
  type UploadedVideoDocument,
  type UserDocument,
} from "@/models";
import {
  escapeRegex,
  isDuplicateKeyError,
  recordAdminAuditLog,
  serializeComment,
  serializePost,
  toObjectId,
  withTransaction,
  type CommentItem,
} from "./db-helpers";

export type { CommentItem } from "./db-helpers";
export type { PostMetricKind };

export interface SavedPostItem {
  id: string;
  userId: string;
  postId: string;
  createdAt: string;
}

export interface LikeItem {
  id: string;
  userId: string;
  postId: string;
  createdAt: string;
}

export type UploadedVideoItem = UploadedVideoDocument;
export type UploadedImageItem = UploadedImageDocument;

export interface PaginatedPostsResult {
  posts: Post[];
  total: number;
  totalPages: number;
  currentPage: number;
}

export interface PaginatedCommentsResult {
  comments: CommentItem[];
  total: number;
  hasMore: boolean;
}

export interface AdminReportItem {
  id: string;
  targetType: ReportTargetType;
  postId?: string;
  postTitle?: string;
  commentId?: string;
  commentContent?: string;
  reporterName?: string;
  contactEmail?: string;
  targetUrl?: string;
  reason: string;
  details?: string;
  status: ReportStatus;
  adminNotes?: string;
  createdAt: string;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  u: number;
  banned: boolean;
  banReason?: string | null;
  createdAt?: string;
}

export interface AdminAuditItem {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface CreatePostInput extends Omit<Post, "id" | "stats"> {
  id?: string;
  uploaderUser?: string;
  stats?: Partial<Post["stats"]>;
}

type PostFilter = Record<string, unknown>;
type PostSort = Record<string, 1 | -1 | { $meta: "textScore" }>;

export interface AuditContext {
  actorId: string;
  actorEmail: string;
}

function getUtcDateKey(offsetDays = 0): string {
  const d = new Date(Date.now() - offsetDays * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

function buildSearchFilter(query: string): PostFilter {
  const clean = query.slice(0, 120);
  const regex = new RegExp(escapeRegex(clean), "i");
  return {
    $or: [
      { title: { $regex: regex } },
      { tags: { $in: [regex] } },
      { category: { $regex: regex } },
      { description: { $regex: regex } },
    ],
  };
}

async function deletePostCascadeInSession(
  postObjectId: Types.ObjectId,
  session: ClientSession,
  preserveReportId?: Types.ObjectId,
): Promise<boolean> {
  const res = await PostModel.deleteOne({ _id: postObjectId }, { session });
  if (res.deletedCount === 0) return false;

  await Promise.all([
    LikeModel.deleteMany({ post: postObjectId }, { session }),
    CommentModel.deleteMany({ post: postObjectId }, { session }),
    SavedPostModel.deleteMany({ post: postObjectId }, { session }),
    PostViewModel.deleteMany({ post: postObjectId }, { session }),
    DailyMetricModel.deleteMany({ post: postObjectId }, { session }),
    ReportModel.deleteMany(
      {
        post: postObjectId,
        ...(preserveReportId ? { _id: { $ne: preserveReportId } } : {}),
      },
      { session },
    ),
  ]);
  return true;
}

async function queryPaginatedPosts(
  filter: PostFilter,
  sort: PostSort,
  page = 1,
  pageSize = 12,
  projection?: Record<string, unknown>,
): Promise<PaginatedPostsResult> {
  await connectMongoose();
  const safePageSize = Math.min(Math.max(1, pageSize), 48);
  const total = await PostModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const validPage = Math.max(1, Math.min(page, totalPages));
  const skip = (validPage - 1) * safePageSize;

  const docs = await PostModel.find(filter, projection)
    .sort(sort)
    .skip(skip)
    .limit(safePageSize)
    .populate("uploaderUser", "name")
    .lean<PostDocument[]>();

  return {
    posts: docs.map(serializePost),
    total,
    totalPages,
    currentPage: validPage,
  };
}

export const dbService = {
  // ─── POSTS QUERIES ─────────────────────────────────
  async getAllPosts(): Promise<Post[]> {
    await connectMongoose();
    const docs = await PostModel.find({})
      .sort({ uploadDate: -1 })
      .limit(200)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getPaginatedPosts(
    page = 1,
    pageSize = 12,
  ): Promise<PaginatedPostsResult> {
    return queryPaginatedPosts({}, { uploadDate: -1 }, page, pageSize);
  },

  async getPaginatedAdminPosts({
    page = 1,
    pageSize = 15,
    query = "",
    category = "all",
  }: {
    page?: number;
    pageSize?: number;
    query?: string;
    category?: string;
  } = {}): Promise<PaginatedPostsResult> {
    const conditions: PostFilter[] = [];
    const trimmedQuery = query.trim();
    if (trimmedQuery) {
      const regex = new RegExp(escapeRegex(trimmedQuery.slice(0, 120)), "i");
      conditions.push({
        $or: [
          { title: { $regex: regex } },
          { uploader: { $regex: regex } },
          { tags: { $in: [regex] } },
        ],
      });
    }
    if (category && category !== "all") {
      conditions.push({ category });
    }
    const filter =
      conditions.length === 0
        ? {}
        : conditions.length === 1
          ? conditions[0]
          : { $and: conditions };

    return queryPaginatedPosts(filter, { uploadDate: -1 }, page, pageSize);
  },

  async getTrendingPosts(limit = 10): Promise<Post[]> {
    await connectMongoose();
    const safeLimit = Math.min(Math.max(1, limit), 50);
    const docs = await PostModel.find({})
      .sort({ "stats.likes": -1, uploadDate: -1 })
      .limit(safeLimit)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getMostViewedPosts(limit = 10): Promise<Post[]> {
    await connectMongoose();
    const safeLimit = Math.min(Math.max(1, limit), 50);
    const docs = await PostModel.find({})
      .sort({ "stats.views": -1, uploadDate: -1 })
      .limit(safeLimit)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getPostById(id: string): Promise<Post | null> {
    const postObjectId = toObjectId(id);
    if (!postObjectId) return null;

    await connectMongoose();
    const doc = await PostModel.findById(postObjectId)
      .populate("uploaderUser", "name")
      .lean<PostDocument | null>();

    return doc ? serializePost(doc) : null;
  },

  async getPostsByCategory(categorySlug: string): Promise<Post[]> {
    await connectMongoose();
    const docs = await PostModel.find({ category: categorySlug })
      .sort({ uploadDate: -1 })
      .limit(100)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getPaginatedPostsByCategory(
    categorySlug: string,
    page = 1,
    pageSize = 12,
  ): Promise<PaginatedPostsResult> {
    const isTrending = categorySlug === "trending";
    const filter: PostFilter = isTrending ? {} : { category: categorySlug };
    const sort: PostSort = isTrending
      ? { "stats.likes": -1, uploadDate: -1 }
      : { uploadDate: -1 };

    return queryPaginatedPosts(filter, sort, page, pageSize);
  },

  async getPostsByTag(tag: string): Promise<Post[]> {
    await connectMongoose();
    const docs = await PostModel.find({ tags: tag })
      .sort({ uploadDate: -1 })
      .limit(100)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getPaginatedPostsByTag(
    tag: string,
    page = 1,
    pageSize = 12,
  ): Promise<PaginatedPostsResult> {
    const escaped = escapeRegex(tag.slice(0, 60)).replace(/-/g, "[- ]?");
    const regex = new RegExp(`^${escaped}$`, "i");
    return queryPaginatedPosts(
      { tags: { $regex: regex } },
      { uploadDate: -1 },
      page,
      pageSize,
    );
  },

  async searchPosts(query: string): Promise<Post[]> {
    await connectMongoose();
    const trimmed = query.trim().slice(0, 120);
    if (!trimmed) return [];

    const textDocs = await PostModel.find(
      { $text: { $search: trimmed } },
      { score: { $meta: "textScore" } },
    )
      .sort({ score: { $meta: "textScore" }, uploadDate: -1 })
      .limit(50)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    if (textDocs.length > 0) {
      return textDocs.map(serializePost);
    }

    const docs = await PostModel.find(buildSearchFilter(trimmed.toLowerCase()))
      .sort({ uploadDate: -1 })
      .limit(50)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getPaginatedSearchPosts(
    searchQuery: string,
    page = 1,
    pageSize = 12,
  ): Promise<PaginatedPostsResult> {
    await connectMongoose();
    const trimmed = searchQuery.trim().slice(0, 120);
    if (!trimmed) {
      return { posts: [], total: 0, totalPages: 1, currentPage: 1 };
    }

    const textFilter: PostFilter = { $text: { $search: trimmed } };
    const textTotal = await PostModel.countDocuments(textFilter);
    if (textTotal > 0) {
      return queryPaginatedPosts(
        textFilter,
        { score: { $meta: "textScore" }, uploadDate: -1 },
        page,
        pageSize,
        { score: { $meta: "textScore" } },
      );
    }

    return queryPaginatedPosts(
      buildSearchFilter(trimmed),
      { uploadDate: -1 },
      page,
      pageSize,
    );
  },

  async getRelatedPosts(currentPost: Post, limit = 8): Promise<Post[]> {
    const postObjectId = toObjectId(currentPost.id);
    const safeLimit = Math.min(Math.max(1, limit), 24);
    await connectMongoose();

    const docs = await PostModel.find({
      ...(postObjectId ? { _id: { $ne: postObjectId } } : {}),
      $or: [
        { category: currentPost.category },
        { tags: { $in: currentPost.tags } },
      ],
    })
      .sort({ "stats.likes": -1, uploadDate: -1 })
      .limit(safeLimit)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  // ─── POST MUTATIONS (ADMIN) ───────────────────────
  async createPost(
    postData: CreatePostInput,
    audit?: AuditContext,
  ): Promise<Post> {
    const uploaderUserId = postData.uploaderUser
      ? toObjectId(postData.uploaderUser)
      : null;

    const createdDoc = await withTransaction(async (session) => {
      const [created] = await PostModel.create(
        [
          {
            title: postData.title,
            slug: postData.slug,
            description: postData.description,
            category: postData.category,
            tags: postData.tags,
            uploader: postData.uploader,
            ...(uploaderUserId ? { uploaderUser: uploaderUserId } : {}),
            uploadDate: postData.uploadDate,
            thumbnailUrl: postData.thumbnailUrl,
            images: postData.images,
            videoLinks: postData.videoLinks,
            stats: {
              views: postData.stats?.views ?? 0,
              plays: postData.stats?.plays ?? 0,
              likes: postData.stats?.likes ?? 0,
              comments: postData.stats?.comments ?? 0,
              photoCount: postData.images?.length ?? 0,
              videoCount: postData.videoLinks?.length ?? 0,
            },
            createdAt: new Date().toISOString(),
          },
        ],
        { session },
      );

      if (audit) {
        await recordAdminAuditLog({
          actorId: audit.actorId,
          actorEmail: audit.actorEmail,
          action: "post.create",
          targetType: "post",
          targetId: created._id.toString(),
          summary: `Created post "${postData.title}" (${postData.category})`,
          session,
        });
      }

      return created;
    });

    if (uploaderUserId) {
      await createdDoc.populate("uploaderUser", "name");
    }

    return serializePost(createdDoc.toObject() as PostDocument);
  },

  async updatePost(
    id: string,
    postData: Partial<Post>,
    audit?: AuditContext,
  ): Promise<Post | null> {
    const postObjectId = toObjectId(id);
    if (!postObjectId) return null;

    return withTransaction(async (session) => {
      const current = await PostModel.findById(postObjectId)
        .select("stats")
        .session(session)
        .lean<{ stats?: Post["stats"] } | null>();
      if (!current) return null;

      const updatedStats = {
        views: current.stats?.views ?? 0,
        plays: current.stats?.plays ?? 0,
        likes: current.stats?.likes ?? 0,
        comments: current.stats?.comments ?? 0,
        ...(postData.stats || {}),
        photoCount: postData.images
          ? postData.images.length
          : (current.stats?.photoCount ?? 0),
        videoCount: postData.videoLinks
          ? postData.videoLinks.length
          : (current.stats?.videoCount ?? 0),
      };

      const { id: _ignoredId, ...fields } = postData;
      const updatedDoc = await PostModel.findByIdAndUpdate(
        postObjectId,
        {
          $set: {
            ...fields,
            stats: updatedStats,
            updatedAt: new Date().toISOString(),
          },
        },
        { returnDocument: "after", session },
      )
        .populate("uploaderUser", "name")
        .lean<PostDocument | null>();

      if (!updatedDoc) return null;

      if (audit) {
        await recordAdminAuditLog({
          actorId: audit.actorId,
          actorEmail: audit.actorEmail,
          action: "post.update",
          targetType: "post",
          targetId: id,
          summary: `Updated post "${updatedDoc.title}"`,
          session,
        });
      }

      return serializePost(updatedDoc);
    });
  },

  async deletePost(id: string, audit?: AuditContext): Promise<boolean> {
    const postObjectId = toObjectId(id);
    if (!postObjectId) return false;

    return withTransaction(async (session) => {
      const deleted = await deletePostCascadeInSession(postObjectId, session);
      if (!deleted) return false;

      if (audit) {
        await recordAdminAuditLog({
          actorId: audit.actorId,
          actorEmail: audit.actorEmail,
          action: "post.delete",
          targetType: "post",
          targetId: id,
          summary: `Deleted post ${id}`,
          session,
        });
      }

      return true;
    });
  },

  // ─── ENGAGEMENT: DEDUPLICATED VIEWS & VIDEO PLAYS ─
  async incrementPostMetrics(
    postId: string,
    visitorKey: string,
    kind: PostMetricKind = "view",
  ): Promise<boolean> {
    const postObjectId = toObjectId(postId);
    if (!postObjectId || !visitorKey) return false;

    try {
      return await withTransaction(async (session) => {
        const postExists = await PostModel.exists({ _id: postObjectId }).session(
          session,
        );
        if (!postExists) return false;

        const now = new Date();
        const existing = await PostViewModel.findOne({
          post: postObjectId,
          visitorKey,
          kind,
        }).session(session);

        if (existing) {
          if (
            !shouldCountMetricWithinWindow(
              existing.lastCountedAt,
              now.getTime(),
              SIX_HOURS_MS,
            )
          ) {
            return false;
          }
          await PostViewModel.updateOne(
            { _id: existing._id },
            { $set: { lastCountedAt: now, createdAt: now } },
            { session },
          );
        } else {
          await PostViewModel.create(
            [
              {
                post: postObjectId,
                visitorKey,
                kind,
                lastCountedAt: now,
                createdAt: now,
              },
            ],
            { session },
          );
        }

        const field = kind === "play" ? "stats.plays" : "stats.views";
        const dailyField = kind === "play" ? "plays" : "views";
        const todayKey = getUtcDateKey(0);

        await Promise.all([
          PostModel.updateOne(
            { _id: postObjectId },
            { $inc: { [field]: 1 } },
            { session },
          ),
          DailyMetricModel.updateOne(
            { date: todayKey, post: postObjectId },
            { $inc: { [dailyField]: 1 } },
            { upsert: true, session },
          ),
        ]);

        return true;
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        return false;
      }
      throw err;
    }
  },

  async incrementPostViews(
    postId: string,
    visitorKey?: string,
  ): Promise<boolean> {
    if (!visitorKey) return false;
    return this.incrementPostMetrics(postId, visitorKey, "view");
  },

  async getSitemapEntries(
    page = 1,
    pageSize = 5000,
  ): Promise<{
    posts: { id: string; lastModified: string }[];
    tags: string[];
    totalPosts: number;
    totalPages: number;
    currentPage: number;
  }> {
    await connectMongoose();
    const safeLimit = Math.min(Math.max(1, pageSize), 5000);
    const totalPosts = await PostModel.countDocuments({});
    const totalPages = Math.max(1, Math.ceil(totalPosts / safeLimit));
    const currentPage = Math.max(1, Math.min(page, totalPages));
    const skip = (currentPage - 1) * safeLimit;

    const docs = await PostModel.find({})
      .sort({ uploadDate: -1 })
      .skip(skip)
      .limit(safeLimit)
      .select("_id uploadDate updatedAt tags")
      .lean<
        {
          _id: Types.ObjectId;
          uploadDate: string;
          updatedAt?: string;
          tags?: string[];
        }[]
      >();

    const tagSet = new Set<string>();
    const posts = docs.map((doc) => {
      for (const tag of doc.tags ?? []) {
        const clean = tag.trim().toLowerCase();
        if (clean) tagSet.add(clean);
      }
      return {
        id: doc._id.toString(),
        lastModified: doc.updatedAt || doc.uploadDate,
      };
    });

    return {
      posts,
      tags: Array.from(tagSet).slice(0, 2000),
      totalPosts,
      totalPages,
      currentPage,
    };
  },

  // ─── ENGAGEMENT: ONE-WAY LIKES (TRANSACTIONAL) ───
  async hasUserLiked(userId: string, postId: string): Promise<boolean> {
    const userObjectId = toObjectId(userId);
    const postObjectId = toObjectId(postId);
    if (!userObjectId || !postObjectId) return false;

    await connectMongoose();
    const existing = await LikeModel.exists({
      user: userObjectId,
      post: postObjectId,
    });
    return Boolean(existing);
  },

  async likePost(
    userId: string,
    postId: string,
  ): Promise<{
    success: boolean;
    alreadyLiked: boolean;
    likes: number;
    message: string;
  }> {
    const userObjectId = toObjectId(userId);
    const postObjectId = toObjectId(postId);
    if (!userObjectId || !postObjectId) {
      return {
        success: false,
        alreadyLiked: false,
        likes: 0,
        message: "Invalid user or post reference",
      };
    }

    try {
      return await withTransaction(async (session) => {
        const post = await PostModel.findById(postObjectId)
          .select("stats.likes")
          .session(session)
          .lean<{ stats?: { likes?: number } } | null>();

        if (!post) {
          return {
            success: false,
            alreadyLiked: false,
            likes: 0,
            message: "Post not found",
          };
        }

        const existing = await LikeModel.exists({
          user: userObjectId,
          post: postObjectId,
        }).session(session);

        if (existing) {
          return {
            success: false,
            alreadyLiked: true,
            likes: post.stats?.likes ?? 0,
            message: "You already liked this post",
          };
        }

        await LikeModel.create(
          [
            {
              post: postObjectId,
              user: userObjectId,
              createdAt: new Date().toISOString(),
            },
          ],
          { session },
        );

        const updated = await PostModel.findByIdAndUpdate(
          postObjectId,
          { $inc: { "stats.likes": 1 } },
          { returnDocument: "after", session },
        )
          .select("stats.likes")
          .lean<{ stats?: { likes?: number } } | null>();

        return {
          success: true,
          alreadyLiked: false,
          likes: updated?.stats?.likes ?? 1,
          message: "Post liked!",
        };
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const post = await this.getPostById(postId);
        return {
          success: false,
          alreadyLiked: true,
          likes: post?.stats.likes ?? 0,
          message: "You already liked this post",
        };
      }
      throw err;
    }
  },

  // ─── BOOKMARKS (RACE-SAFE) ────────────────────────
  async getSavedPostIds(userId: string): Promise<string[]> {
    const userObjectId = toObjectId(userId);
    if (!userObjectId) return [];

    await connectMongoose();
    const docs = await SavedPostModel.find({ user: userObjectId })
      .sort({ createdAt: -1 })
      .select("post -_id")
      .lean<{ post: Types.ObjectId }[]>();

    return docs.map((d) => d.post.toString());
  },

  async isPostSaved(userId: string, postId: string): Promise<boolean> {
    const userObjectId = toObjectId(userId);
    const postObjectId = toObjectId(postId);
    if (!userObjectId || !postObjectId) return false;

    await connectMongoose();
    const existing = await SavedPostModel.exists({
      user: userObjectId,
      post: postObjectId,
    });
    return Boolean(existing);
  },

  async toggleSavePost(
    userId: string,
    postId: string,
  ): Promise<{ saved: boolean }> {
    const userObjectId = toObjectId(userId);
    const postObjectId = toObjectId(postId);
    if (!userObjectId || !postObjectId) {
      throw new Error("Invalid user or post reference");
    }

    await connectMongoose();
    const postExists = await PostModel.exists({ _id: postObjectId });
    if (!postExists) {
      throw new Error("Post not found");
    }

    const deleted = await SavedPostModel.findOneAndDelete({
      user: userObjectId,
      post: postObjectId,
    });
    if (deleted) {
      return { saved: false };
    }

    try {
      await SavedPostModel.create({
        post: postObjectId,
        user: userObjectId,
        createdAt: new Date().toISOString(),
      });
      return { saved: true };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        return { saved: true };
      }
      throw err;
    }
  },

  async getSavedPostsForUser(userId: string): Promise<Post[]> {
    const userObjectId = toObjectId(userId);
    if (!userObjectId) return [];

    await connectMongoose();
    const savedDocs = await SavedPostModel.find({ user: userObjectId })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate<{ post: PostDocument | null }>({
        path: "post",
        populate: { path: "uploaderUser", select: "name" },
      })
      .lean();

    return savedDocs
      .map((entry) => entry.post)
      .filter((post): post is PostDocument => Boolean(post))
      .map(serializePost);
  },

  // ─── COMMENTS (PAGINATED + TRANSACTIONAL) ─────────
  async getPaginatedCommentsForPost(
    postId: string,
    page = 1,
    limit = 20,
  ): Promise<PaginatedCommentsResult> {
    const postObjectId = toObjectId(postId);
    if (!postObjectId) {
      return { comments: [], total: 0, hasMore: false };
    }

    await connectMongoose();
    const safeLimit = Math.min(Math.max(1, limit), 50);
    const safePage = Math.max(1, page);
    const skip = (safePage - 1) * safeLimit;

    const [total, docs] = await Promise.all([
      CommentModel.countDocuments({ post: postObjectId }),
      CommentModel.find({ post: postObjectId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .populate("user", "name image")
        .lean<CommentDocument[]>(),
    ]);

    return {
      comments: docs.map((doc) => serializeComment(doc)),
      total,
      hasMore: skip + docs.length < total,
    };
  },

  async getCommentsForPost(
    postId: string,
    limit = 20,
  ): Promise<CommentItem[]> {
    const res = await this.getPaginatedCommentsForPost(postId, 1, limit);
    return res.comments;
  },

  async addComment(
    postId: string,
    userId: string,
    userName: string,
    userImage: string | null,
    content: string,
  ): Promise<CommentItem> {
    const postObjectId = toObjectId(postId);
    const userObjectId = toObjectId(userId);
    if (!postObjectId || !userObjectId) {
      throw new Error("Invalid post or user reference");
    }

    const commentDoc = await withTransaction(async (session) => {
      const postExists = await PostModel.exists({ _id: postObjectId }).session(
        session,
      );
      if (!postExists) {
        throw new Error("Post no longer exists");
      }

      const [created] = await CommentModel.create(
        [
          {
            post: postObjectId,
            user: userObjectId,
            content,
            createdAt: new Date().toISOString(),
          },
        ],
        { session },
      );

      await PostModel.updateOne(
        { _id: postObjectId },
        { $inc: { "stats.comments": 1 } },
        { session },
      );

      return created;
    });

    await commentDoc.populate("user", "name image");
    return serializeComment(
      commentDoc.toObject() as CommentDocument,
      userName,
      userImage,
    );
  },

  async deleteComment(commentId: string, userId: string): Promise<boolean> {
    const commentObjectId = toObjectId(commentId);
    const userObjectId = toObjectId(userId);
    if (!commentObjectId || !userObjectId) return false;

    return withTransaction(async (session) => {
      const deleted = await CommentModel.findOneAndDelete(
        { _id: commentObjectId, user: userObjectId },
        { session },
      ).lean<CommentDocument | null>();

      if (!deleted) return false;

      await PostModel.updateOne(
        { _id: deleted.post, "stats.comments": { $gt: 0 } },
        { $inc: { "stats.comments": -1 } },
        { session },
      );
      return true;
    });
  },

  // ─── ADMIN ANALYTICS & DASHBOARD STATS ────────────
  async getAdminStats() {
    await connectMongoose();
    const today = getUtcDateKey(0);
    const sevenDaysAgo = getUtcDateKey(6);
    const thirtyDaysAgo = getUtcDateKey(29);

    const [
      totalPosts,
      totalUsers,
      totalComments,
      openReports,
      engagementAgg,
      dailyAgg,
    ] = await Promise.all([
      PostModel.countDocuments(),
      UserModel.countDocuments(),
      CommentModel.countDocuments(),
      ReportModel.countDocuments({ status: "open" }),
      PostModel.aggregate<{
        totalLikes: number;
        totalViews: number;
        totalPlays: number;
      }>([
        {
          $group: {
            _id: null,
            totalLikes: { $sum: "$stats.likes" },
            totalViews: { $sum: "$stats.views" },
            totalPlays: { $sum: { $ifNull: ["$stats.plays", 0] } },
          },
        },
      ]),
      DailyMetricModel.aggregate<{
        viewsToday: number;
        playsToday: number;
        views7d: number;
        plays7d: number;
        views30d: number;
        plays30d: number;
      }>([
        { $match: { date: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: null,
            viewsToday: {
              $sum: { $cond: [{ $eq: ["$date", today] }, "$views", 0] },
            },
            playsToday: {
              $sum: { $cond: [{ $eq: ["$date", today] }, "$plays", 0] },
            },
            views7d: {
              $sum: { $cond: [{ $gte: ["$date", sevenDaysAgo] }, "$views", 0] },
            },
            plays7d: {
              $sum: { $cond: [{ $gte: ["$date", sevenDaysAgo] }, "$plays", 0] },
            },
            views30d: { $sum: "$views" },
            plays30d: { $sum: "$plays" },
          },
        },
      ]),
    ]);

    return {
      totalPosts,
      totalUsers,
      totalComments,
      openReports,
      totalLikes: engagementAgg[0]?.totalLikes ?? 0,
      totalViews: engagementAgg[0]?.totalViews ?? 0,
      totalPlays: engagementAgg[0]?.totalPlays ?? 0,
      viewsToday: dailyAgg[0]?.viewsToday ?? 0,
      playsToday: dailyAgg[0]?.playsToday ?? 0,
      views7d: dailyAgg[0]?.views7d ?? 0,
      plays7d: dailyAgg[0]?.plays7d ?? 0,
      views30d: dailyAgg[0]?.views30d ?? 0,
      plays30d: dailyAgg[0]?.plays30d ?? 0,
    };
  },

  // ─── REPORTS & MODERATION ─────────────────────────
  async createReport({
    targetType,
    postId,
    commentId,
    reporterUserId,
    reporterKey,
    contactEmail,
    targetUrl,
    reason,
    details,
  }: {
    targetType: ReportTargetType;
    postId?: string;
    commentId?: string;
    reporterUserId?: string;
    reporterKey: string;
    contactEmail?: string;
    targetUrl?: string;
    reason: string;
    details?: string;
  }) {
    await connectMongoose();
    const postObj = postId ? toObjectId(postId) : null;
    const commentObj = commentId ? toObjectId(commentId) : null;
    const reporterObj = reporterUserId ? toObjectId(reporterUserId) : null;

    if (targetType === "post") {
      if (!postObj || !(await PostModel.exists({ _id: postObj }))) {
        throw new Error("Referenced post does not exist.");
      }
    }

    if (targetType === "comment") {
      if (!commentObj || !(await CommentModel.exists({ _id: commentObj }))) {
        throw new Error("Referenced comment does not exist.");
      }
    }

    try {
      await ReportModel.create({
        targetType,
        post: postObj,
        comment: commentObj,
        reporterUser: reporterObj,
        reporterKey,
        contactEmail,
        targetUrl,
        reason,
        details,
        status: "open",
      });
      return { alreadyReported: false };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        return { alreadyReported: true };
      }
      throw err;
    }
  },

  async getAdminReports(
    status: ReportStatus | "all" = "open",
    page = 1,
    pageSize = 20,
  ): Promise<{
    reports: AdminReportItem[];
    total: number;
    totalPages: number;
    currentPage: number;
  }> {
    await connectMongoose();
    const filter = status === "all" ? {} : { status };
    const safeLimit = Math.min(Math.max(1, pageSize), 50);
    const total = await ReportModel.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const validPage = Math.max(1, Math.min(page, totalPages));
    const skip = (validPage - 1) * safeLimit;

    const docs = await ReportModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate("post", "title")
      .populate("comment", "content")
      .populate("reporterUser", "name email")
      .lean<
        (Omit<ReportDocument, "post" | "comment" | "reporterUser"> & {
          post?: { _id: Types.ObjectId; title?: string } | null;
          comment?: { _id: Types.ObjectId; content?: string } | null;
          reporterUser?: { _id: Types.ObjectId; name?: string } | null;
        })[]
      >();

    return {
      reports: docs.map((d) => ({
        id: d._id.toString(),
        targetType: d.targetType,
        postId: d.post?._id?.toString(),
        postTitle: d.post?.title,
        commentId: d.comment?._id?.toString(),
        commentContent: d.comment?.content,
        reporterName: d.reporterUser?.name,
        contactEmail: d.contactEmail,
        targetUrl: d.targetUrl,
        reason: d.reason,
        details: d.details,
        status: d.status,
        adminNotes: d.adminNotes,
        createdAt: d.createdAt.toISOString(),
      })),
      total,
      totalPages,
      currentPage: validPage,
    };
  },

  async resolveAdminReport({
    reportId,
    adminId,
    adminEmail,
    nextStatus,
    adminNotes,
    deleteTarget = false,
  }: {
    reportId: string;
    adminId: string;
    adminEmail: string;
    nextStatus: "resolved" | "dismissed";
    adminNotes?: string;
    deleteTarget?: boolean;
  }): Promise<boolean> {
    if (!VALID_REPORT_RESOLUTION_STATUSES.has(nextStatus)) {
      throw new Error("Invalid report resolution status");
    }

    const reportObj = toObjectId(reportId);
    const adminObj = toObjectId(adminId);
    if (!reportObj || !adminObj) return false;

    return withTransaction(async (session) => {
      const report = await ReportModel.findById(reportObj)
        .session(session)
        .lean();
      if (!report) return false;

      if (deleteTarget) {
        if (report.targetType === "comment" && report.comment) {
          const deletedComment = await CommentModel.findByIdAndDelete(
            report.comment,
            { session },
          ).lean();
          if (deletedComment) {
            await PostModel.updateOne(
              { _id: deletedComment.post, "stats.comments": { $gt: 0 } },
              { $inc: { "stats.comments": -1 } },
              { session },
            );
          }
        } else if (report.post) {
          await deletePostCascadeInSession(report.post, session, reportObj);
        }
      }

      await ReportModel.updateOne(
        { _id: reportObj },
        {
          $set: {
            status: nextStatus,
            resolvedBy: adminObj,
            adminNotes: adminNotes?.trim() || undefined,
            updatedAt: new Date(),
          },
        },
        { session },
      );

      await recordAdminAuditLog({
        actorId: adminId,
        actorEmail: adminEmail,
        action: deleteTarget
          ? "report.resolve_and_delete"
          : `report.${nextStatus}`,
        targetType: report.targetType,
        targetId: report._id.toString(),
        summary: `${nextStatus} ${report.targetType} report (${report.reason})`,
        session,
      });

      return true;
    });
  },

  // ─── ADMIN USER MANAGEMENT ────────────────────────
  async getAdminUsers({
    page = 1,
    pageSize = 20,
    query = "",
  }: {
    page?: number;
    pageSize?: number;
    query?: string;
  } = {}): Promise<{
    users: AdminUserItem[];
    total: number;
    totalPages: number;
    currentPage: number;
  }> {
    await connectMongoose();
    const trimmed = query.trim();
    const filter = trimmed
      ? {
          $or: [
            { name: { $regex: new RegExp(escapeRegex(trimmed), "i") } },
            { email: { $regex: new RegExp(escapeRegex(trimmed), "i") } },
          ],
        }
      : {};

    const safeLimit = Math.min(Math.max(1, pageSize), 50);
    const total = await UserModel.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const validPage = Math.max(1, Math.min(page, totalPages));
    const skip = (validPage - 1) * safeLimit;

    const docs = await UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean<UserDocument[]>();

    return {
      users: docs.map((u) => ({
        id: u._id.toString(),
        name: u.name || "Unnamed User",
        email: u.email,
        image: u.image ?? null,
        u: u.u ?? 0,
        banned: Boolean(u.banned),
        banReason: u.banReason ?? null,
        createdAt:
          u.createdAt instanceof Date ? u.createdAt.toISOString() : undefined,
      })),
      total,
      totalPages,
      currentPage: validPage,
    };
  },

  async updateUserModeration({
    targetUserId,
    actorId,
    actorEmail,
    banned,
    banReason,
    roleU,
  }: {
    targetUserId: string;
    actorId: string;
    actorEmail: string;
    banned?: boolean;
    banReason?: string | null;
    roleU?: number;
  }): Promise<boolean> {
    if (targetUserId === actorId) {
      throw new Error("You cannot change your own admin status or ban yourself.");
    }
    const userObj = toObjectId(targetUserId);
    if (!userObj) return false;

    const update: Record<string, unknown> = {};
    if (typeof banned === "boolean") {
      update.banned = banned;
      update.banReason = banned
        ? banReason?.trim() || "Violation of terms"
        : null;
    }
    if (roleU === 0 || roleU === 1) {
      update.u = roleU;
    }

    return withTransaction(async (session) => {
      const res = await UserModel.updateOne(
        { _id: userObj },
        { $set: update },
        { session },
      );
      if (res.matchedCount === 0) return false;

      if (banned === true && mongoose.connection.db) {
        // Immediately revoke all active Better Auth sessions on the same MongoClient session
        await mongoose.connection.db
          .collection("session")
          .deleteMany(
            { userId: { $in: [userObj, targetUserId] as never[] } },
            { session: session as never },
          );
      }

      await recordAdminAuditLog({
        actorId,
        actorEmail,
        action:
          typeof banned === "boolean"
            ? banned
              ? "user.ban"
              : "user.unban"
            : "user.role_update",
        targetType: "user",
        targetId: targetUserId,
        summary: `Updated user ${targetUserId}: ${JSON.stringify(update)}`,
        session,
      });
      return true;
    });
  },

  async getRecentAuditLogs(limit = 15): Promise<AdminAuditItem[]> {
    await connectMongoose();
    const docs = await AdminAuditLogModel.find({})
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 50))
      .lean();

    return docs.map((d) => ({
      id: d._id.toString(),
      actorEmail: d.actorEmail,
      action: d.action,
      targetType: d.targetType,
      targetId: d.targetId,
      summary: d.summary,
      createdAt: d.createdAt.toISOString(),
    }));
  },

  // ─── UPLOADED VIDEOS (MEDIA LIBRARY) ──────────────
  async getUploadedVideos(): Promise<UploadedVideoItem[]> {
    await connectMongoose();
    return UploadedVideoModel.find({})
      .sort({ createdAt: -1 })
      .limit(200)
      .select("-_id")
      .lean<UploadedVideoItem[]>();
  },

  async getUploadedVideoById(id: string): Promise<UploadedVideoItem | null> {
    await connectMongoose();
    return UploadedVideoModel.findOne({ id })
      .select("-_id")
      .lean<UploadedVideoItem | null>();
  },

  async isVideoReferencedByAnyPost(urls: string[]): Promise<boolean> {
    const clean = urls.map((u) => u.trim()).filter(Boolean);
    if (clean.length === 0) return false;

    await connectMongoose();
    const used = await PostModel.exists({ "videoLinks.url": { $in: clean } });
    return Boolean(used);
  },

  async createUploadedVideo(
    item: Omit<UploadedVideoItem, "id" | "createdAt"> & {
      id?: string;
      createdAt?: string;
    },
  ): Promise<UploadedVideoItem> {
    await connectMongoose();
    const video: UploadedVideoItem = {
      ...item,
      id:
        item.id ||
        `uv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: item.createdAt || new Date().toISOString(),
    };

    await UploadedVideoModel.create({ ...video });
    return video;
  },

  async deleteUploadedVideo(id: string, audit?: AuditContext): Promise<boolean> {
    return withTransaction(async (session) => {
      const res = await UploadedVideoModel.deleteOne({ id }, { session });
      if (res.deletedCount === 0) return false;

      if (audit) {
        await recordAdminAuditLog({
          actorId: audit.actorId,
          actorEmail: audit.actorEmail,
          action: "video.delete",
          targetType: "video",
          targetId: id,
          summary: `Deleted uploaded video ${id}`,
          session,
        });
      }
      return true;
    });
  },

  // ─── UPLOADED IMAGES (MEDIA LIBRARY) ──────────────
  async getUploadedImages(): Promise<UploadedImageItem[]> {
    await connectMongoose();
    return UploadedImageModel.find({})
      .sort({ createdAt: -1 })
      .limit(200)
      .select("-_id")
      .lean<UploadedImageItem[]>();
  },

  async getUploadedImageById(id: string): Promise<UploadedImageItem | null> {
    await connectMongoose();
    return UploadedImageModel.findOne({ id })
      .select("-_id")
      .lean<UploadedImageItem | null>();
  },

  async createUploadedImage(
    item: Omit<UploadedImageItem, "id" | "createdAt"> & {
      id?: string;
      createdAt?: string;
    },
  ): Promise<UploadedImageItem> {
    await connectMongoose();
    const image: UploadedImageItem = {
      ...item,
      id:
        item.id ||
        `img_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: item.createdAt || new Date().toISOString(),
    };

    await UploadedImageModel.create({ ...image });
    return image;
  },

  async deleteUploadedImage(id: string, audit?: AuditContext): Promise<boolean> {
    return withTransaction(async (session) => {
      const res = await UploadedImageModel.deleteOne({ id }, { session });
      if (res.deletedCount === 0) return false;

      if (audit) {
        await recordAdminAuditLog({
          actorId: audit.actorId,
          actorEmail: audit.actorEmail,
          action: "image.delete",
          targetType: "image",
          targetId: id,
          summary: `Deleted uploaded image ${id}`,
          session,
        });
      }
      return true;
    });
  },
};
