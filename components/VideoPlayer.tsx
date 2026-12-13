"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import type { VideoLink } from "@/types/post";
import { getSafeImageUrl } from "@/lib/utils";
import { Play, ExternalLink } from "lucide-react";

const HlsCustomPlayer = dynamic(() => import("./HlsCustomPlayer"), {
  ssr: false,
  loading: () => (
    <div className="w-full aspect-video rounded-2xl bg-black border border-[#262626] animate-pulse" />
  ),
});

interface VideoPlayerProps {
  postId?: string;
  videoLinks: VideoLink[];
  title: string;
  poster?: string;
  autoStart?: boolean;
}

function isDirectVideoStream(url: string = ""): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes(".m3u8") ||
    lower.includes(".mp4") ||
    lower.includes(".webm") ||
    lower.includes(".mkv") ||
    lower.includes(".mov") ||
    lower.includes("/hls/")
  );
}

export default function VideoPlayer({
  postId,
  videoLinks,
  title,
  poster,
  autoStart = false,
}: VideoPlayerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasStarted, setHasStarted] = useState(autoStart);
  const playTrackedRef = useRef(false);

  const notifyPlay = useCallback(() => {
    if (!postId || playTrackedRef.current) return;
    playTrackedRef.current = true;
    fetch("/api/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId, kind: "play" }),
      keepalive: true,
    }).catch(() => {});
  }, [postId]);

  const activeLink = videoLinks?.[activeIndex] || videoLinks?.[0];
  const isDirect = activeLink ? isDirectVideoStream(activeLink.url) : false;

  useEffect(() => {
    if (autoStart && hasStarted && !isDirect) {
      notifyPlay();
    }
  }, [autoStart, hasStarted, isDirect, notifyPlay]);

  if (!videoLinks || videoLinks.length === 0 || !activeLink) return null;

  const handleServerChange = (idx: number) => {
    setActiveIndex(idx);
    setHasStarted(true);
    if (!isDirectVideoStream(videoLinks[idx]?.url || "")) {
      notifyPlay();
    }
  };

  return (
    <section className="space-y-2.5 sm:space-y-3">
      {/* Top Header: Compact Responsive Server Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
          <h2 className="text-[11px] sm:text-xs font-semibold text-[#f5f5f5] uppercase tracking-wider font-display flex items-center gap-1.5 sm:gap-2">
            <span>Streaming Player</span>
            <span className="px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold bg-[#1a1114] text-rose-400 border border-[#6b1d2b] tracking-normal">
              {isDirect ? "HLS HD" : "720p HD"}
            </span>
          </h2>
        </div>

        {/* Server Selection (Server 1, Server 2, etc.) */}
        {videoLinks.length > 1 && (
          <div className="flex items-center gap-1 p-0.5 sm:p-1 rounded-xl bg-[#141414] border border-[#242424] overflow-x-auto hide-scrollbar max-w-full">
            {videoLinks.map((link, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={idx}
                  onClick={() => handleServerChange(idx)}
                  className={`flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/60 hover:bg-rose-500/25 shadow-sm"
                      : "bg-[#1a1114] text-zinc-200 border-[#6b1d2b]/70 hover:bg-[#241318] hover:border-rose-500/60 hover:text-white"
                  }`}
                  aria-label={`Switch to Server ${idx + 1}`}
                >
                  <Play className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${isActive ? "fill-rose-400 text-rose-400" : "text-rose-400"}`} />
                  <span>Server {idx + 1}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Video View Area */}
      {isDirect ? (
        /* HLS / Native HTML5 Custom Video Player */
        <HlsCustomPlayer
          key={activeLink.url}
          src={activeLink.url}
          poster={poster}
          title={title}
          onPlaybackStart={notifyPlay}
        />
      ) : (
        /* Third-Party Embed Player with Click-to-Play Poster Guard */
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-[#262626] shadow-2xl">
          {!hasStarted && poster ? (
            /* Poster & Stream Launch Screen (protects page speed from 3rd party scripts until user plays) */
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center select-none">
              <Image
                src={getSafeImageUrl(poster, true)}
                alt={title}
                fill
                priority
                referrerPolicy="no-referrer"
                className="object-cover blur-xs scale-105 opacity-65"
                unoptimized
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />

              <div className="relative z-10 space-y-2.5 sm:space-y-4 max-w-md">
                <button
                  onClick={() => {
                    setHasStarted(true);
                    notifyPlay();
                  }}
                  className="w-11 h-11 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full bg-accent hover:bg-accent-hover text-white flex items-center justify-center mx-auto shadow-xl shadow-accent/40 hover:scale-110 active:scale-95 transition-all cursor-pointer group"
                  aria-label="Start streaming video"
                >
                  <Play className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 ml-0.5 fill-current group-hover:scale-105 transition-transform" />
                </button>
                <div>
                  <h3 className="text-xs sm:text-sm md:text-base font-bold text-white drop-shadow truncate">
                    {title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-zinc-300 mt-0.5 sm:mt-1">
                    Click to stream via{" "}
                    <strong className="text-accent">
                      Server {activeIndex + 1}
                    </strong>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Active Embed Iframe */
            <iframe
              key={activeLink.url}
              src={activeLink.url}
              title={`${title} - ${activeLink.label}`}
              className="absolute inset-0 w-full h-full border-0"
              allowFullScreen
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            />
          )}
        </div>
      )}

      {/* Bottom Info Bar */}
      {activeLink.url && (
        <div className="flex justify-end px-1 text-xs text-[#737373]">
          <a
            href={activeLink.url.replace("/e/", "/v/")}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-zinc-300 transition-colors inline-flex items-center gap-1 text-[11px]"
          >
            <span>Open external host</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </section>
  );
}
