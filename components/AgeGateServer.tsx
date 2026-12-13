import { cookies, headers } from "next/headers";
import { AGE_COOKIE_NAME, isValidAgeGateToken } from "@/lib/age-gate";
import AgeGateOverlay from "./AgeGateOverlay";

const CRAWLER_UA =
  /googlebot|bingbot|yandex|baidu|duckduckbot|slurp|applebot|facebookexternalhit|twitterbot/i;

export default async function AgeGateServer() {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);

  const ua = headerStore.get("user-agent") || "";
  if (CRAWLER_UA.test(ua)) {
    return null;
  }

  const token = cookieStore.get(AGE_COOKIE_NAME)?.value;
  if (isValidAgeGateToken(token)) {
    return null;
  }

  return <AgeGateOverlay />;
}
