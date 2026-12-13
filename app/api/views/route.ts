import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dbService, type PostMetricKind } from "@/lib/db";
import {
  VISITOR_COOKIE_NAME,
  signToken,
  verifySignedToken,
} from "@/lib/age-gate";

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|googlebot|bingbot|yandex|baidu|duckduckbot|facebookexternalhit|twitterbot|whatsapp|telegrambot|discordbot|headless|lighthouse|curl|wget|python-requests/i;

export async function POST(req: NextRequest) {
  try {
    const purpose =
      req.headers.get("sec-purpose") ||
      req.headers.get("purpose") ||
      req.headers.get("next-router-prefetch") ||
      "";
    if (purpose.toLowerCase().includes("prefetch") || purpose === "1") {
      return NextResponse.json({ counted: false, reason: "prefetch" });
    }

    const userAgent = req.headers.get("user-agent") || "";
    if (!userAgent || BOT_UA_PATTERN.test(userAgent)) {
      return NextResponse.json({ counted: false, reason: "bot" });
    }

    const body = (await req.json().catch(() => null)) as {
      postId?: string;
      kind?: string;
    } | null;
    const postId = body?.postId?.trim();
    if (!postId) {
      return NextResponse.json({ error: "Missing postId" }, { status: 400 });
    }
    const kind: PostMetricKind = body?.kind === "play" ? "play" : "view";

    const verifiedCookieId = verifySignedToken(
      req.cookies.get(VISITOR_COOKIE_NAME)?.value,
    );
    const forwarded = req.headers.get("x-forwarded-for");
    const ip =
      req.headers.get("x-real-ip") ||
      forwarded?.split(",")[0]?.trim() ||
      "unknown";
    const salt = process.env.BETTER_AUTH_SECRET || "zpo-view-salt";

    // Use the server-signed HttpOnly visitor ID when present; otherwise fall
    // back to a hashed IP+UA fingerprint so cookie-stripping bots stay bucketed.
    const identitySource = verifiedCookieId
      ? `vid:${verifiedCookieId}`
      : `fp:${ip}:${userAgent}`;
    const visitorKey = createHash("sha256")
      .update(`${salt}:${identitySource}`)
      .digest("hex");

    const counted = await dbService.incrementPostMetrics(
      postId,
      visitorKey,
      kind,
    );

    const response = NextResponse.json({ counted, kind });
    if (!verifiedCookieId) {
      response.cookies.set(VISITOR_COOKIE_NAME, signToken(randomUUID()), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 6,
        secure: process.env.NODE_ENV === "production",
      });
    }
    return response;
  } catch {
    return NextResponse.json({ counted: false });
  }
}
