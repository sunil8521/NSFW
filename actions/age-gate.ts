"use server";

import { cookies } from "next/headers";
import { AGE_COOKIE_NAME, createAgeGateToken } from "@/lib/age-gate";

export async function confirmAgeVerificationAction() {
  const cookieStore = await cookies();
  cookieStore.set(AGE_COOKIE_NAME, createAgeGateToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });

  return { verified: true };
}
