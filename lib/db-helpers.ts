import mongoose, { Types, type ClientSession } from "mongoose";
import type { Post } from "@/types/post";
import { connectMongoose } from "./mongoose";
import {
  AdminAuditLogModel,
  RateLimitModel,
  type CommentDocument,
  type PopulatedUserRef,
  type PostDocument,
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

export function toObjectId(id: string): Types.ObjectId | null {
  if (!id || !/^[0-9a-fA-F]{24}$/.test(id) || !Types.ObjectId.isValid(id)) {
    return null;
  }
  return new Types.ObjectId(id);
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isPopulatedRef(
  val: unknown,
): val is { _id: Types.ObjectId; name?: string; image?: string | null } {
  return Boolean(
    val && typeof val === "object" && "_id" in val && !("_bsontype" in val),
  );
}

export function serializePost(doc: PostDocument): Post {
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
      plays: doc.stats?.plays ?? 0,
      likes: doc.stats?.likes ?? 0,
      comments: doc.stats?.comments ?? 0,
      photoCount: doc.stats?.photoCount ?? 0,
      videoCount: doc.stats?.videoCount ?? 0,
    },
  };
}

export function serializeComment(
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

export async function withTransaction<T>(
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  await connectMongoose();
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  );
}

/**
 * MongoDB TTL-backed sliding rate limiter (zero external dependencies).
 */
export async function checkRateLimit(
  key: string,
  maxHits: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number }> {
  await connectMongoose();
  const now = new Date();

  const existing = await RateLimitModel.findOneAndUpdate(
    { key, expiresAt: { $gt: now } },
    { $inc: { count: 1 } },
    { returnDocument: "after" },
  ).lean<{ count: number } | null>();

  if (existing) {
    return {
      allowed: existing.count <= maxHits,
      remaining: Math.max(0, maxHits - existing.count),
    };
  }

  try {
    const reset = await RateLimitModel.findOneAndUpdate(
      { key },
      {
        $set: {
          count: 1,
          expiresAt: new Date(Date.now() + windowSeconds * 1000),
        },
      },
      { upsert: true, returnDocument: "after" },
    ).lean<{ count: number } | null>();

    const count = reset?.count ?? 1;
    return {
      allowed: count <= maxHits,
      remaining: Math.max(0, maxHits - count),
    };
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      const retry = await RateLimitModel.findOneAndUpdate(
        { key },
        { $inc: { count: 1 } },
        { returnDocument: "after" },
      ).lean<{ count: number } | null>();
      const count = retry?.count ?? 1;
      return {
        allowed: count <= maxHits,
        remaining: Math.max(0, maxHits - count),
      };
    }
    throw err;
  }
}

export async function recordAdminAuditLog({
  actorId,
  actorEmail,
  action,
  targetType,
  targetId,
  summary,
  session,
}: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  session?: ClientSession;
}) {
  const actorObj = toObjectId(actorId);
  if (!actorObj) {
    throw new Error(`Invalid admin actorId for audit log (${action})`);
  }

  await connectMongoose();
  try {
    await AdminAuditLogModel.create(
      [
        {
          actor: actorObj,
          actorEmail,
          action,
          targetType,
          targetId,
          summary,
        },
      ],
      session ? { session } : undefined,
    );
  } catch (err) {
    console.error("[AUDIT_LOG_FAILURE]", {
      action,
      targetType,
      targetId,
      actorEmail,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}
