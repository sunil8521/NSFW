import { NextRequest, NextResponse } from "next/server";

function isAllowedImageHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "imagetwist.com" || lower.endsWith(".imagetwist.com");
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return new NextResponse("Missing url parameter", { status: 400 });
  }

  try {
    const parsed = new URL(targetUrl);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      !isAllowedImageHost(parsed.hostname)
    ) {
      return new NextResponse("Forbidden domain", { status: 403 });
    }

    const upstream = await fetch(parsed.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(8000),
      cache: "force-cache",
    });

    if (!upstream.ok) {
      return new NextResponse("Failed to fetch upstream image", {
        status: upstream.status,
      });
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return new NextResponse("Invalid upstream content type", { status: 415 });
    }

    const arrayBuffer = await upstream.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "CDN-Cache-Control": "public, max-age=31536000, immutable",
        Vary: "Accept",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Proxy error";
    return new NextResponse(message, { status: 500 });
  }
}
