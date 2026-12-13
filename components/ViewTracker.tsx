"use client";

import { useEffect } from "react";

export default function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    if (!postId) return;

    const storageKey = `viewed:${postId}`;
    try {
      if (sessionStorage.getItem(storageKey)) {
        return;
      }
    } catch {
      // Ignore storage access errors in private contexts
    }

    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(storageKey, "1");
      } catch {
        // Ignore storage write errors
      }

      fetch("/api/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId }),
        keepalive: true,
      }).catch(() => null);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [postId]);

  return null;
}
