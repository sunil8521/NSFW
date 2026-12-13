"use server";

import { revalidatePath, updateTag } from "next/cache";
import dns from "node:dns";
import { requireAdmin } from "@/lib/auth/dal";
import { dbService } from "@/lib/db";
import { recordAdminAuditLog } from "@/lib/db-helpers";
import { sanitizeVideoError } from "@/services/video/errors";
import { deleteStreamtapeFile } from "@/services/video/streamtape.service";
import { deleteVidaraFile } from "@/services/video/vidara.service";

dns.setDefaultResultOrder("ipv4first");

/**
 * Server Action: Delete a video from Streamtape & Vidara first, then MongoDB.
 */
export async function deleteUploadedVideoAction(
  id: string,
  deleteFromHosts = true,
): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdmin();

  if (!id) {
    return { success: false, error: "Missing video id" };
  }

  try {
    const video = await dbService.getUploadedVideoById(id);

    if (video) {
      const candidateUrls = [
        video.streamtape?.embedUrl,
        video.streamtape?.watchUrl,
        video.vidara?.embedUrl,
        video.vidara?.watchUrl,
      ].filter((u): u is string => Boolean(u));

      const inUse = await dbService.isVideoReferencedByAnyPost(candidateUrls);
      if (inUse) {
        return {
          success: false,
          error:
            "Cannot delete this video because it is still used in one or more published posts.",
        };
      }
    }

    if (deleteFromHosts && video) {
      const fallback: { success: boolean; error?: string } = { success: true };
      const [stRes, vdRes] = await Promise.all([
        video.streamtape?.fileId
          ? deleteStreamtapeFile(video.streamtape.fileId)
          : Promise.resolve(fallback),
        video.vidara?.filecode
          ? deleteVidaraFile(video.vidara.filecode)
          : Promise.resolve(fallback),
      ]);

      if (!stRes.success) {
        return { success: false, error: stRes.error };
      }

      if (!vdRes.success) {
        return { success: false, error: vdRes.error };
      }
    }

    const deleted = await dbService.deleteUploadedVideo(id);

    if (deleted) {
      await recordAdminAuditLog({
        actorId: session.user.id,
        actorEmail: session.user.email,
        action: "video.delete",
        targetType: "video",
        targetId: id,
        summary: `Deleted uploaded video "${video?.title || id}"`,
      });
    }

    updateTag("admin-videos");
    updateTag("admin-audit");
    revalidatePath("/admin/posts/new");

    return { success: deleted };
  } catch (err) {
    console.error("deleteUploadedVideoAction error:", sanitizeVideoError(err));
    return {
      success: false,
      error: sanitizeVideoError(err) || "Failed to delete video.",
    };
  }
}
