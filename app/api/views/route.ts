import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dbService } from "@/lib/db";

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
    } | null;
    const postId = body?.postId?.trim();
    if (!postId) {
      return NextResponse.json({ error: "Missing postId" }, { status: 400 });
    }

    const forwarded = req.headers.get("x-forwarded-for");
    const ip =
      forwarded?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const salt = process.env.BETTER_AUTH_SECRET || "zpo-view-salt";

    const visitorKey = createHash("sha256")
      .update(`${salt}:${ip}:${userAgent}`)
      .digest("hex");

    const counted = await dbService.incrementPostViews(postId, visitorKey);
    return NextResponse.json({ counted });
  } catch {
    return NextResponse.json({ counted: false });
  }
}
