"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { getSafeDisplayName } from "@/lib/alias-generator";
import { dbService } from "@/lib/db";

export async function getAdminUsersAction(params: {
  page?: number;
  pageSize?: number;
  query?: string;
} = {}) {
  await requireAdmin();
  return dbService.getAdminUsers(params);
}

export async function updateUserModerationAction(input: {
  targetUserId: string;
  banned?: boolean;
  banReason?: string | null;
  roleU?: number;
}): Promise<{ success: boolean; error?: string }> {
  const session = await requireAdmin();

  try {
    const ok = await dbService.updateUserModeration({
      targetUserId: input.targetUserId,
      actorId: session.user.id,
      actorEmail: getSafeDisplayName(session.user),
      banned: input.banned,
      banReason: input.banReason,
      roleU: input.roleU,
    });

    if (!ok) {
      return { success: false, error: "User not found." };
    }

    updateTag("admin-users");
    updateTag("admin-stats");
    updateTag("admin-audit");
    revalidatePath("/admin");
    revalidatePath("/admin/users");

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update user.",
    };
  }
}
