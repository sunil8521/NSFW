import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import {
  AGE_COOKIE_NAME,
  isCrawlerUserAgent,
  isValidAgeGateToken,
} from "@/lib/age-gate";
import AgeGateOverlay from "./AgeGateOverlay";

export default async function AgeGateServer() {
  await connection();
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);

  const ua = headerStore.get("user-agent") || "";
  if (isCrawlerUserAgent(ua)) {
    return null;
  }

  const token = cookieStore.get(AGE_COOKIE_NAME)?.value;
  try {
    if (isValidAgeGateToken(token)) {
      return null;
    }
  } catch {
    // Fail closed if signing secret is invalid/missing
  }

  return <AgeGateOverlay />;
}
