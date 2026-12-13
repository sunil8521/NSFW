"use server";

import crypto from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { requireAdmin } from "@/lib/auth/dal";
import { getSafeDisplayName } from "@/lib/alias-generator";
import { getSigningSecret } from "@/lib/age-gate";
import { dbService } from "@/lib/db";
import { checkRateLimit } from "@/lib/db-helpers";
import {
  VALID_REPORT_RESOLUTION_STATUSES,
  validateComplianceReportFields,
} from "@/lib/validation";
import type { ReportTargetType } from "@/models";

const ALLOWED_TARGETS = new Set<ReportTargetType>([
  "post",
  "comment",
  "dmca",
  "takedown",
]);

export async function submitReportAction(input: {
  targetType: ReportTargetType;
  postId?: string;
  commentId?: string;
  contactEmail?: string;
  targetUrl?: string;
  reason: string;
  details?: string;
}): Promise<{ success: boolean; alreadyReported?: boolean; error?: string }> {
  if (!ALLOWED_TARGETS.has(input.targetType)) {
    return { success: false, error: "Invalid report category." };
  }

  const reason = input.reason?.trim() || "";
  if (reason.length < 3 || reason.length > 120) {
    return { success: false, error: "Please select or enter a valid reason." };
  }

  let validatedFields: {
    contactEmail?: string;
    targetUrl?: string;
    details?: string;
  };
  try {
    validatedFields = validateComplianceReportFields({
      targetType: input.targetType,
      contactEmail: input.contactEmail,
      targetUrl: input.targetUrl,
      details: input.details,
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Invalid report details.",
    };
  }

  const hdrs = await headers();
  const session = await auth.api.getSession({ headers: hdrs }).catch(() => null);
  const ip =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip") ||
    "unknown";
  const salt = getSigningSecret();
  const reporterKey = session?.user?.id
    ? `u:${session.user.id}`
    : `ip:${crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24)}`;

  try {
    const rate = await checkRateLimit(`report:${reporterKey}`, 5, 300);
    if (!rate.allowed) {
      return {
        success: false,
        error: "Too many reports submitted recently. Please wait a few minutes.",
      };
    }

    const res = await dbService.createReport({
      targetType: input.targetType,
      postId: input.postId,
      commentId: input.commentId,
      reporterUserId: session?.user?.id,
      reporterKey,
      contactEmail: validatedFields.contactEmail,
      targetUrl: validatedFields.targetUrl,
      reason,
      details: validatedFields.details,
    });

    updateTag("admin-reports");
    revalidatePath("/admin");
    revalidatePath("/admin/reports");

    return {
      success: true,
      alreadyReported: res.alreadyReported,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to submit report.",
    };
  }
}

export async function getAdminReportsAction(
  status: "open" | "resolved" | "dismissed" | "all" = "open",
  page = 1,
) {
  await requireAdmin();
  return dbService.getAdminReports(status, page, 20);
}

export async function resolveAdminReportAction(input: {
  reportId: string;
  nextStatus: "resolved" | "dismissed";
  adminNotes?: string;
  deleteTarget?: boolean;
}) {
  const session = await requireAdmin();
  if (!VALID_REPORT_RESOLUTION_STATUSES.has(input.nextStatus)) {
    throw new Error("Invalid report status");
  }

  const ok = await dbService.resolveAdminReport({
    reportId: input.reportId,
    adminId: session.user.id,
    adminEmail: getSafeDisplayName(session.user),
    nextStatus: input.nextStatus,
    adminNotes: input.adminNotes,
    deleteTarget: Boolean(input.deleteTarget),
  });

  if (!ok) {
    throw new Error("Report not found");
  }

  updateTag("admin-reports");
  updateTag("admin-stats");
  updateTag("posts");
  updateTag("admin-posts");
  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/posts");

  return { success: true };
}
