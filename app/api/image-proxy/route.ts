import { NextRequest, NextResponse } from "next/server";
import {
  normalizeProxyImageContentType,
  parseProxyImageUrl,
  resolveSafeProxyRedirectUrl,
} from "@/lib/validation";

const MAX_PROXY_BYTES = 15 * 1024 * 1024; // 15 MB cap
const MAX_PROXY_REDIRECTS = 3;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

async function fetchWithSafeRedirects(initialUrl: URL): Promise<Response> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_PROXY_REDIRECTS; hop++) {
    const res = await fetch(currentUrl.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.8",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      cache: "force-cache",
    });

    if (REDIRECT_STATUSES.has(res.status)) {
      await res.body?.cancel().catch(() => {});
      const nextUrl = resolveSafeProxyRedirectUrl(
        res.headers.get("location"),
        currentUrl.toString(),
      );
      if (!nextUrl) {
        return new NextResponse("Forbidden redirect target", { status: 403 });
      }
      currentUrl = nextUrl;
      continue;
    }

    return res;
  }

  return new NextResponse("Too many redirects", { status: 400 });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return new NextResponse("Missing url parameter", { status: 400 });
  }

  const parsed = parseProxyImageUrl(targetUrl);
  if (!parsed) {
    return new NextResponse("Forbidden URL or host", { status: 403 });
  }

  try {
    const upstream = await fetchWithSafeRedirects(parsed);
    if (upstream instanceof NextResponse) {
      return upstream;
    }

    if (!upstream.ok) {
      return new NextResponse("Failed to fetch upstream image", {
        status: upstream.status,
      });
    }

    const mime = normalizeProxyImageContentType(
      upstream.headers.get("content-type"),
    );
    if (!mime) {
      return new NextResponse("Unsupported upstream image type", {
        status: 415,
      });
    }

    const declaredLength = Number(upstream.headers.get("content-length") || 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_PROXY_BYTES) {
      return new NextResponse("Image exceeds 15 MB limit", { status: 413 });
    }

    if (!upstream.body) {
      return new NextResponse("Empty upstream body", { status: 502 });
    }

    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        received += value.byteLength;
        if (received > MAX_PROXY_BYTES) {
          await reader.cancel().catch(() => {});
          return new NextResponse("Image exceeds 15 MB limit", { status: 413 });
        }
        chunks.push(value);
      }
    }

    const body = Buffer.concat(chunks.map((c) => Buffer.from(c)));

    return new NextResponse(body, {
      headers: {
        "Content-Type": mime,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "CDN-Cache-Control": "public, max-age=31536000, immutable",
        Vary: "Accept",
      },
    });
  } catch {
    return new NextResponse("Upstream image fetch failed", { status: 502 });
  }
}
