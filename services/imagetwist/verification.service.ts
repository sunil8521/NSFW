import { dbService, type UploadedImageItem } from "@/lib/db";
import { connectMongoose } from "@/lib/mongoose";
import {
  ImageUploadJobModel,
  UploadedImageModel,
  type ImageUploadJobDocument,
} from "@/models";
import { apiRequestWithRetry } from "./client";
import { ImageUploadError, UPLOAD_ERRORS } from "./errors";
import { getUploadReceipt } from "./ticket.service";

const PAGE_USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

async function resolvePublishedCdnUrls(pageUrl: string) {
  let directUrl = pageUrl;
  let thumbnailUrl = pageUrl;

  try {
    const page = await apiRequestWithRetry(
      pageUrl,
      {
        timeoutMs: 10000,
        headers: { "User-Agent": PAGE_USER_AGENT },
      },
      1,
    );

    directUrl =
      page.text.match(
        /https:\/\/[a-z0-9.-]+\.imagetwist\.com\/i\/[0-9]+\/[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+(?:\/[^"'\s<]+)?/,
      )?.[0] || directUrl;
    thumbnailUrl =
      page.text.match(
        /https:\/\/[a-z0-9.-]+\.imagetwist\.com\/th\/[0-9]+\/[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+/,
      )?.[0] || thumbnailUrl;
  } catch {
    // Fallback cleanly to pageUrl if CDN HTML scrape fails transiently
  }

  if (thumbnailUrl === pageUrl && directUrl.includes("/i/")) {
    thumbnailUrl = directUrl.replace(
      /\/i\/(\d+\/[a-zA-Z0-9_-]+)\.[a-zA-Z0-9]+.*/,
      "/th/$1.jpg",
    );
  }

  return { directUrl, thumbnailUrl };
}

async function persistPublishedImage(
  job: ImageUploadJobDocument,
  file: NonNullable<Awaited<ReturnType<typeof getUploadReceipt>>["file"]>,
): Promise<UploadedImageItem> {
  await connectMongoose();

  if (job.publishedImage) {
    const existingDoc = await UploadedImageModel.findById(job.publishedImage)
      .select("-_id")
      .lean<UploadedImageItem | null>();
    if (existingDoc) return existingDoc;
  }

  const { directUrl, thumbnailUrl } = await resolvePublishedCdnUrls(
    file.page_url,
  );

  let savedImage: UploadedImageItem;
  try {
    savedImage = await dbService.createUploadedImage({
      title: job.title,
      originalName: job.originalName,
      size: job.sizeBytes,
      code: file.code,
      pageUrl: file.page_url,
      directUrl,
      thumbnailUrl,
      alternateUrls: file.alternate_page_urls || {},
    });
  } catch (err) {
    throw new ImageUploadError(
      err instanceof Error ? err.message : "Failed to save published image",
      UPLOAD_ERRORS.DATABASE_ERROR,
      true,
    );
  }

  const docRef = await UploadedImageModel.findOne({ id: savedImage.id })
    .select("_id")
    .lean<{ _id: ImageUploadJobDocument["_id"] } | null>();

  await ImageUploadJobModel.updateOne(
    { _id: job._id },
    {
      $set: {
        status: "complete",
        publishedImage: docRef?._id ?? null,
        errorCode: undefined,
        errorMessage: undefined,
        retryable: false,
        updatedAt: new Date(),
      },
    },
  );

  return savedImage;
}

/**
 * Checks ticket receipt once (or up to `shortPollAttempts` quick intervals right after transfer).
 * Never maps ImageTwist `registered` to complete — maps it to internal `verifying`.
 */
export async function checkAndFinalizeJobReceipt(
  job: ImageUploadJobDocument,
  shortPollAttempts = 1,
): Promise<
  | { status: "complete"; image: UploadedImageItem; pageUrl: string }
  | { status: "verifying"; ticketId: string }
> {
  if (!job.ticketId) {
    throw new ImageUploadError(
      "Missing upload ticket reference.",
      UPLOAD_ERRORS.VERIFICATION_FAILED,
      true,
    );
  }

  for (let i = 0; i < shortPollAttempts; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1500));

    const receipt = await getUploadReceipt(job.ticketId);

    if (receipt.status === "complete" && receipt.file) {
      const image = await persistPublishedImage(job, receipt.file);
      return {
        status: "complete",
        image,
        pageUrl: receipt.file.page_url,
      };
    }

    if (receipt.status === "expired") {
      await ImageUploadJobModel.updateOne(
        { _id: job._id },
        {
          $set: {
            status: "failed",
            errorCode: UPLOAD_ERRORS.TICKET_EXPIRED,
            errorMessage: "ImageTwist upload ticket expired before publication.",
            retryable: true,
            updatedAt: new Date(),
          },
        },
      );
      throw new ImageUploadError(
        "Upload ticket expired on ImageTwist. Please retry.",
        UPLOAD_ERRORS.TICKET_EXPIRED,
        true,
      );
    }
  }

  // `pending` or `registered`: keep job in `verifying` so UI/poll checks without blocking action
  await ImageUploadJobModel.updateOne(
    { _id: job._id },
    {
      $set: {
        status: "verifying",
        updatedAt: new Date(),
      },
    },
  );

  return { status: "verifying", ticketId: job.ticketId };
}
