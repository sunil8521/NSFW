import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { sanitizeVideoError, VIDEO_ERRORS } from "@/services/video/errors";
import { uploadVideoWithTracking } from "@/services/video/upload.service";
import type { VideoFailureError, VideoProgressEvent } from "@/types/video.types";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const customTitle = (formData.get("title") as string | null)?.trim() || "";
  const jobId = (formData.get("jobId") as string | null)?.trim() || undefined;

  if (!file || file.size === 0) {
    return Response.json(
      {
        error: "Please select a video file to upload.",
        code: VIDEO_ERRORS.NO_FILE,
      },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: VideoProgressEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`),
          );
        } catch {}
      };

      try {
        const { savedVideo, jobId: completedJobId } =
          await uploadVideoWithTracking({
            file,
            customTitle,
            jobId,
            userId: session.user.id,
            signal: req.signal,
            onProgress: send,
          });

        revalidateTag("admin-videos", "max");

        send({
          stage: "completed",
          percent: 100,
          streamtapePercent: 100,
          vidaraPercent: 100,
          jobId: completedJobId,
          message: "Uploads finished and saved to database!",
          result: savedVideo,
        });
      } catch (err) {
        console.error("POST /api/admin/auto-upload error:", sanitizeVideoError(err));
        const extra = err as { failure?: VideoFailureError; jobId?: string };
        const failure: VideoFailureError = extra.failure ?? {
          code: VIDEO_ERRORS.UNKNOWN_ERROR,
          message: sanitizeVideoError(err) || "Video upload failed",
          retryable: true,
        };

        send({
          stage: "error",
          percent: 0,
          jobId: extra.jobId,
          message: failure.message,
          error: failure,
        });
      } finally {
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
