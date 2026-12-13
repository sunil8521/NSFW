import { Types } from "mongoose";
import type { Post } from "@/types/post";
import { connectMongoose } from "./mongoose";
import {
  CommentModel,
  LikeModel,
  PostModel,
  PostViewModel,
  SavedPostModel,
  UploadedImageModel,
  UploadedVideoModel,
  UserModel,
  type CommentDocument,
  type PopulatedUserRef,
  type PostDocument,
  type UploadedImageDocument,
  type UploadedVideoDocument,
} from "@/models";

export interface CommentItem {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  userImage?: string | null;
  content: string;
  createdAt: string;
}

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

export interface CreatePostInput extends Omit<Post, "id" | "stats"> {
  id?: string;
  uploaderUser?: string;
  stats?: Partial<Post["stats"]>;
}

type PostFilter = Record<string, unknown>;
type PostSort = Record<string, 1 | -1>;

function toObjectId(id: string): Types.ObjectId | null {
  if (!id || !/^[0-9a-fA-F]{24}$/.test(id) || !Types.ObjectId.isValid(id)) {
    return null;
  }
  return new Types.ObjectId(id);
}

function isPopulatedRef(
  val: unknown,
): val is { _id: Types.ObjectId; name?: string; image?: string | null } {
  return Boolean(
    val && typeof val === "object" && "_id" in val && !("_bsontype" in val),
  );
}

function serializePost(doc: PostDocument): Post {
  const populatedAuthor = isPopulatedRef(doc.uploaderUser)
    ? doc.uploaderUser
    : null;

  return {
    id: doc._id.toString(),
    title: doc.title,
    slug: doc.slug,
    ...(doc.description !== undefined ? { description: doc.description } : {}),
    category: doc.category,
    tags: doc.tags ?? [],
    uploader: populatedAuthor?.name || doc.uploader,
    uploadDate: doc.uploadDate,
    thumbnailUrl: doc.thumbnailUrl ?? "",
    images: doc.images ?? [],
    videoLinks: (doc.videoLinks ?? []).map((v) => ({
      label: v.label,
      url: v.url,
      provider: v.provider,
    })),
    stats: {
      views: doc.stats?.views ?? 0,
      likes: doc.stats?.likes ?? 0,
      comments: doc.stats?.comments ?? 0,
      photoCount: doc.stats?.photoCount ?? 0,
      videoCount: doc.stats?.videoCount ?? 0,
    },
  };
}

function serializeComment(
  doc: CommentDocument,
  fallbackName = "Anonymous",
  fallbackImage: string | null = null,
): CommentItem {
  const populatedUser = isPopulatedRef(doc.user)
    ? (doc.user as PopulatedUserRef)
    : null;

  return {
    id: doc._id.toString(),
    postId: doc.post.toString(),
    userId: populatedUser ? populatedUser._id.toString() : doc.user.toString(),
    userName: populatedUser?.name || fallbackName,
    userImage:
      populatedUser && populatedUser.image !== undefined
        ? populatedUser.image
        : fallbackImage,
    content: doc.content,
    createdAt: doc.createdAt,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSearchFilter(query: string): PostFilter {
  const regex = new RegExp(escapeRegex(query), "i");
  return {
    $or: [
      { title: { $regex: regex } },
      { description: { $regex: regex } },
      { tags: { $in: [regex] } },
      { category: { $regex: regex } },
    ],
  };
}

async function queryPaginatedPosts(
  filter: PostFilter,
  sort: PostSort,
  page = 1,
  pageSize = 12,
): Promise<PaginatedPostsResult> {
  await connectMongoose();
  const safePageSize = Math.min(Math.max(1, pageSize), 48);
  const total = await PostModel.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const validPage = Math.max(1, Math.min(page, totalPages));
  const skip = (validPage - 1) * safePageSize;

  const docs = await PostModel.find(filter)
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

  async getTrendingPosts(limit = 10): Promise<Post[]> {
    await connectMongoose();
    const docs = await PostModel.find({})
      .sort({ "stats.likes": -1, uploadDate: -1 })
      .limit(limit)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getMostViewedPosts(limit = 10): Promise<Post[]> {
    await connectMongoose();
    const docs = await PostModel.find({})
      .sort({ "stats.views": -1, uploadDate: -1 })
      .limit(limit)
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
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  async getPaginatedPostsByTag(
    tag: string,
    page = 1,
    pageSize = 12,
  ): Promise<PaginatedPostsResult> {
    const escaped = escapeRegex(tag).replace(/-/g, "[- ]?");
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
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];

    const docs = await PostModel.find(buildSearchFilter(trimmed))
      .sort({ uploadDate: -1 })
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
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      return { posts: [], total: 0, totalPages: 1, currentPage: 1 };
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
    await connectMongoose();

    const docs = await PostModel.find({
      ...(postObjectId ? { _id: { $ne: postObjectId } } : {}),
      $or: [
        { category: currentPost.category },
        { tags: { $in: currentPost.tags } },
      ],
    })
      .limit(limit)
      .populate("uploaderUser", "name")
      .lean<PostDocument[]>();

    return docs.map(serializePost);
  },

  // ─── POST MUTATIONS (ADMIN) ───────────────────────
  async createPost(postData: CreatePostInput): Promise<Post> {
    await connectMongoose();
    const uploaderUserId = postData.uploaderUser
      ? toObjectId(postData.uploaderUser)
      : null;

    const created = await PostModel.create({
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
        likes: postData.stats?.likes ?? 0,
        comments: postData.stats?.comments ?? 0,
        photoCount: postData.images?.length ?? 0,
        videoCount: postData.videoLinks?.length ?? 0,
      },
      createdAt: new Date().toISOString(),
    });

    if (uploaderUserId) {
      await created.populate("uploaderUser", "name");
    }

    return serializePost(created.toObject() as PostDocument);
  },

  async updatePost(id: string, postData: Partial<Post>): Promise<Post | null> {
    const postObjectId = toObjectId(id);
    if (!postObjectId) return null;

    await connectMongoose();
    const current = await this.getPostById(id);
    if (!current) return null;

    const updatedStats = {
      ...current.stats,
      ...(postData.stats || {}),
      photoCount: postData.images
        ? postData.images.length
        : current.stats.photoCount,
      videoCount: postData.videoLinks
        ? postData.videoLinks.length
        : current.stats.videoCount,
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
      { returnDocument: "after" },
    )
      .populate("uploaderUser", "name")
      .lean<PostDocument | null>();

    return updatedDoc ? serializePost(updatedDoc) : null;
  },

  async deletePost(id: string): Promise<boolean> {
    const postObjectId = toObjectId(id);
    if (!postObjectId) return false;

    await connectMongoose();
    const res = await PostModel.deleteOne({ _id: postObjectId });
    if (res.deletedCount > 0) {
      await Promise.all([
        LikeModel.deleteMany({ post: postObjectId }),
        CommentModel.deleteMany({ post: postObjectId }),
        SavedPostModel.deleteMany({ post: postObjectId }),
        PostViewModel.deleteMany({ post: postObjectId }),
      ]);
      return true;
    }
    return false;
  },

  // ─── ENGAGEMENT: DEDUPLICATED VIEWS ───────────────
  async incrementPostViews(
    postId: string,
    visitorKey?: string,
  ): Promise<boolean> {
    const postObjectId = toObjectId(postId);
    if (!postObjectId) return false;

    await connectMongoose();
    if (visitorKey) {
      try {
        await PostViewModel.create({
          post: postObjectId,
          visitorKey,
          createdAt: new Date(),
        });
      } catch (err: unknown) {
        if (
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: number }).code === 11000
        ) {
          return false;
        }
        throw err;
      }
    }

    await PostModel.updateOne(
      { _id: postObjectId },
      { $inc: { "stats.views": 1 } },
    );
    return true;
  },

  async getSitemapEntries(): Promise<{
    posts: { id: string; lastModified: string }[];
    tags: string[];
  }> {
    await connectMongoose();
    const docs = await PostModel.find({})
      .sort({ uploadDate: -1 })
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
      tags: Array.from(tagSet),
    };
  },

  // ─── ENGAGEMENT: ONE-WAY LIKES (REFERENCED) ───────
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

    await connectMongoose();
    const existing = await LikeModel.exists({
      user: userObjectId,
      post: postObjectId,
    });
    if (existing) {
      const post = await this.getPostById(postId);
      return {
        success: false,
        alreadyLiked: true,
        likes: post?.stats.likes ?? 0,
        message: "You already liked this post",
      };
    }

    try {
      await LikeModel.create({
        post: postObjectId,
        user: userObjectId,
        createdAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: number }).code === 11000
      ) {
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

    const updatedPost = await PostModel.findByIdAndUpdate(
      postObjectId,
      { $inc: { "stats.likes": 1 } },
      { returnDocument: "after" },
    ).lean<PostDocument | null>();

    return {
      success: true,
      alreadyLiked: false,
      likes: updatedPost?.stats.likes ?? 1,
      message: "Post liked!",
    };
  },

  // ─── BOOKMARKS (SAVED POSTS WITH REF + POPULATE) ───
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
    const existing = await SavedPostModel.findOneAndDelete({
      user: userObjectId,
      post: postObjectId,
    });
    if (existing) {
      return { saved: false };
    }

    await SavedPostModel.create({
      post: postObjectId,
      user: userObjectId,
      createdAt: new Date().toISOString(),
    });
    return { saved: true };
  },

  async getSavedPostsForUser(userId: string): Promise<Post[]> {
    const userObjectId = toObjectId(userId);
    if (!userObjectId) return [];

    await connectMongoose();
    const savedDocs = await SavedPostModel.find({ user: userObjectId })
      .sort({ createdAt: -1 })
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

  // ─── COMMENTS (REFERENCED + POPULATED USER) ────────
  async getCommentsForPost(postId: string): Promise<CommentItem[]> {
    const postObjectId = toObjectId(postId);
    if (!postObjectId) return [];

    await connectMongoose();
    const docs = await CommentModel.find({ post: postObjectId })
      .sort({ createdAt: -1 })
      .populate("user", "name image")
      .lean<CommentDocument[]>();

    return docs.map((doc) => serializeComment(doc));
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

    await connectMongoose();
    const created = await CommentModel.create({
      post: postObjectId,
      user: userObjectId,
      content,
      createdAt: new Date().toISOString(),
    });

    await Promise.all([
      created.populate("user", "name image"),
      PostModel.updateOne(
        { _id: postObjectId },
        { $inc: { "stats.comments": 1 } },
      ),
    ]);

    return serializeComment(
      created.toObject() as CommentDocument,
      userName,
      userImage,
    );
  },

  async deleteComment(commentId: string, userId: string): Promise<boolean> {
    const commentObjectId = toObjectId(commentId);
    const userObjectId = toObjectId(userId);
    if (!commentObjectId || !userObjectId) return false;

    await connectMongoose();
    const deleted = await CommentModel.findOneAndDelete({
      _id: commentObjectId,
      user: userObjectId,
    }).lean<CommentDocument | null>();

    if (deleted) {
      await PostModel.updateOne(
        { _id: deleted.post },
        { $inc: { "stats.comments": -1 } },
      );
      return true;
    }
    return false;
  },

  // ─── ADMIN DASHBOARD STATS ────────────────────────
  async getAdminStats() {
    await connectMongoose();
    const [totalPosts, totalUsers, totalComments, engagementAgg] =
      await Promise.all([
        PostModel.countDocuments(),
        UserModel.countDocuments(),
        CommentModel.countDocuments(),
        PostModel.aggregate<{ totalLikes: number; totalViews: number }>([
          {
            $group: {
              _id: null,
              totalLikes: { $sum: "$stats.likes" },
              totalViews: { $sum: "$stats.views" },
            },
          },
        ]),
      ]);

    return {
      totalPosts,
      totalUsers,
      totalComments,
      totalLikes: engagementAgg[0]?.totalLikes ?? 0,
      totalViews: engagementAgg[0]?.totalViews ?? 0,
    };
  },

  // ─── UPLOADED VIDEOS (MEDIA LIBRARY) ──────────────
  async getUploadedVideos(): Promise<UploadedVideoItem[]> {
    await connectMongoose();
    return UploadedVideoModel.find({})
      .sort({ createdAt: -1 })
      .select("-_id")
      .lean<UploadedVideoItem[]>();
  },

  async getUploadedVideoById(id: string): Promise<UploadedVideoItem | null> {
    await connectMongoose();
    return UploadedVideoModel.findOne({ id })
      .select("-_id")
      .lean<UploadedVideoItem | null>();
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

  async deleteUploadedVideo(id: string): Promise<boolean> {
    await connectMongoose();
    const res = await UploadedVideoModel.deleteOne({ id });
    return res.deletedCount > 0;
  },

  // ─── UPLOADED IMAGES (MEDIA LIBRARY) ──────────────
  async getUploadedImages(): Promise<UploadedImageItem[]> {
    await connectMongoose();
    return UploadedImageModel.find({})
      .sort({ createdAt: -1 })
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

  async deleteUploadedImage(id: string): Promise<boolean> {
    await connectMongoose();
    const res = await UploadedImageModel.deleteOne({ id });
    return res.deletedCount > 0;
  },
};
