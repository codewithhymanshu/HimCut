"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Music2,
  Wifi,
  BatteryFull,
  Sparkles,
  Play,
  ArrowUpRight,
} from "lucide-react";
import { CAPTION_PRESETS } from "@/lib/captionPresets";
import { cn } from "@/lib/utils";

import { preloadStudioFonts } from "@/lib/fontLoader";

const DEMO_PHRASES = [
  ["AAJ", "HUM", "DEKHENGE"],
  ["FEEL", "THE", "Golden"],
  ["WRITE", "YOUR", "History"],
  ["TIME", "TO", "RISE"],
];

export function MobilePreviewSection() {
  const [selectedId, setSelectedId] = useState("liquid-gold-3d");
  const [tick, setTick] = useState(0);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    preloadStudioFonts();
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 700);
    return () => clearInterval(timer);
  }, []);

  const activePreset = CAPTION_PRESETS.find((p) => p.id === selectedId) ?? CAPTION_PRESETS[0];
  const phraseIdx = Math.floor(tick / 3) % DEMO_PHRASES.length;
  const activeWordIdx = tick % 3;
  const phrase = DEMO_PHRASES[phraseIdx];

  return (
    <section id="features" className="relative overflow-hidden px-4 py-20 sm:px-6 lg:py-24">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.16),rgba(6,182,212,0.08)_50%,transparent_72%)] blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left: Sleek iPhone Frame Mockup */}
          <div className="flex justify-center lg:col-span-5">
            <div className="relative w-[300px] rounded-[46px] border-[6px] border-[#1f2235] bg-[#05050A] p-2 shadow-[0_32px_90px_rgba(0,0,0,0.85),0_0_60px_rgba(6,182,212,0.18)] sm:w-[320px]">
              {/* Notch / Dynamic Island */}
              <div className="absolute left-1/2 top-4 z-30 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />

              {/* Screen */}
              <div className="relative h-[600px] overflow-hidden rounded-[36px] bg-gradient-to-b from-[#0a1026] via-[#131032] to-[#05050a]">
                {/* 9:41 Status Bar */}
                <div className="relative z-20 flex items-center justify-between px-6 pt-3.5 text-[11px] font-bold text-white">
                  <span>9:41</span>
                  <div className="flex items-center gap-1.5">
                    <Wifi className="h-3.5 w-3.5" />
                    <BatteryFull className="h-4 w-4" />
                  </div>
                </div>

                {/* Animated studio lighting scene */}
                <div className="pointer-events-none absolute inset-0">
                  <div className="animate-pulse-glow absolute left-1/4 top-1/4 h-48 w-48 rounded-full bg-cyan-500/30 blur-3xl" />
                  <div className="animate-pulse-glow absolute bottom-1/3 right-0 h-44 w-44 rounded-full bg-violet-600/35 blur-3xl [animation-delay:1.5s]" />
                  {/* Behind-text subtle presenter silhouette */}
                  <div className="absolute bottom-0 left-1/2 h-[300px] w-[220px] -translate-x-1/2 rounded-t-[100px] bg-gradient-to-b from-[#1e293b]/95 to-[#060812] shadow-[0_-10px_40px_rgba(6,182,212,0.25)]" />
                  <div className="absolute bottom-[278px] left-1/2 h-[108px] w-[88px] -translate-x-1/2 rounded-full bg-gradient-to-b from-[#d8a482] to-[#8a573b] shadow-[0_0_24px_rgba(6,182,212,0.2)]" />
                  <div className="absolute bottom-[340px] left-1/2 h-[54px] w-[96px] -translate-x-1/2 rounded-t-full bg-[#0d1021]" />
                </div>

                {/* Live Capish-Style 2-Tier Hero-Word Lockup */}
                <div
                  className={cn(
                    "absolute inset-x-4 z-10 flex flex-col items-center justify-center text-center transition-all duration-300",
                    activePreset.defaultDepthBehind ? "top-[21%]" : "bottom-[23%]"
                  )}
                >
                  {/* 2 small clean lead words */}
                  <div className="mb-1 flex items-center justify-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.2em] text-white/90">
                    {phrase.slice(0, 2).map((word, idx) => (
                      <span
                        key={`${word}-${idx}`}
                        className={cn(
                          "transition-all duration-150",
                          idx === activeWordIdx ? "text-white scale-105" : "opacity-75"
                        )}
                        style={{ textShadow: "0 2px 12px rgba(0,0,0,0.85)" }}
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                  {/* 3rd MASSIVE focal hero word */}
                  <span
                    className={cn(
                      "block text-[44px] font-black leading-[0.95] transition-all duration-200",
                      activeWordIdx === 2 ? "scale-110" : "opacity-90"
                    )}
                    style={{
                      fontFamily: `"${
                        activePreset.style.mixedSerifAccent && activePreset.style.secondaryFontFamily
                          ? activePreset.style.secondaryFontFamily
                          : activePreset.style.fontFamily
                      }", serif`,
                      fontStyle:
                        activePreset.style.mixedSerifAccent && activePreset.style.secondaryFontFamily
                          ? activePreset.style.secondaryFontStyle ?? "italic"
                          : activePreset.style.fontStyle,
                      ...(activePreset.style.chromeReflection || activePreset.style.gradientActive
                        ? {
                            backgroundImage: `linear-gradient(180deg, #FFFFFF 0%, ${activePreset.style.gradientStart} 40%, ${activePreset.style.gradientEnd} 88%)`,
                            WebkitBackgroundClip: "text",
                            backgroundClip: "text",
                            color: "transparent",
                            filter: `drop-shadow(0 0 14px ${activePreset.style.glowColor || "#06B6D4"}) drop-shadow(0 6px 14px rgba(0,0,0,0.9))`,
                          }
                        : {
                            color: activePreset.style.activeColor,
                            textShadow: activePreset.style.extrudeDepth
                              ? `2px 2px 0 ${activePreset.style.extrudeColor}, 4px 4px 0 rgba(0,0,0,0.8), 0 10px 26px rgba(0,0,0,0.9)`
                              : `0 0 18px ${activePreset.style.glowColor || "#06B6D4"}`,
                          }),
                    }}
                  >
                    {phrase[2]}
                  </span>
                </div>

                {/* Reels Right Action Column */}
                <div className="absolute bottom-20 right-3 z-20 flex flex-col items-center gap-4 text-white">
                  <button
                    type="button"
                    onClick={() => setLiked((v) => !v)}
                    className="flex flex-col items-center gap-0.5 text-[10px] font-semibold"
                    aria-label="Toggle like preview"
                  >
                    <Heart
                      className={cn(
                        "h-6 w-6 transition",
                        liked ? "fill-rose-500 text-rose-500 scale-110" : "text-white"
                      )}
                    />
                    <span>{liked ? "48.2K" : "48.1K"}</span>
                  </button>
                  <div className="flex flex-col items-center gap-0.5 text-[10px] font-semibold">
                    <MessageCircle className="h-6 w-6" />
                    <span>1,240</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 text-[10px] font-semibold">
                    <Send className="h-5 w-5" />
                    <span>Share</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSaved((v) => !v)}
                    className="flex flex-col items-center gap-0.5"
                    aria-label="Toggle save preview"
                  >
                    <Bookmark
                      className={cn(
                        "h-5 w-5 transition",
                        saved ? "fill-cyan-400 text-cyan-400" : "text-white"
                      )}
                    />
                  </button>
                </div>

                {/* Reels Bottom Overlay */}
                <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-4 pb-5 pt-10">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-violet-600 text-[10px] font-black text-white">
                      HC
                    </div>
                    <span className="text-xs font-bold text-white">@himcut.studio</span>
                    <span className="rounded-md border border-white/30 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      FREE
                    </span>
                  </div>
                  <p className="mt-2 pr-10 text-[11px] leading-snug text-slate-200">
                    Style: <span className="font-semibold text-cyan-300">{activePreset.name}</span> — 3D depth &amp; Hinglish AI auto-captions. Zero watermark.
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-300">
                    <Music2 className="h-3 w-3 text-cyan-400" />
                    <span>Original Audio + Word-Synced SFX</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Preset Selector + Scrollable Cards */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-bold text-cyan-200">
              <Sparkles className="h-3.5 w-3.5" />
              40+ Free AI Presets &amp; 50+ Fonts
            </div>
            <h2 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Preview Every Style <span className="accent-text">Live on Mobile</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Built for Instagram Reels &amp; YouTube Shorts safe zones. Tap any preset below to preview it live inside the iPhone frame — or open it straight inside HimCut Studio with zero login.
            </p>

            {/* Horizontally Scrollable Top Preset Cards */}
            <div className="mt-8 flex gap-3.5 overflow-x-auto pb-4">
              {CAPTION_PRESETS.slice(0, 8).map((preset) => {
                const isSelected = preset.id === selectedId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedId(preset.id)}
                    className={cn(
                      "glass-panel group relative w-[180px] shrink-0 rounded-2xl p-4 text-left transition-all",
                      isSelected
                        ? "border-cyan-400/70 bg-cyan-500/10 shadow-[0_0_28px_rgba(6,182,212,0.25)]"
                        : "hover:border-white/25"
                    )}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                        {preset.badge ?? preset.category}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {preset.viewsLabel}
                      </span>
                    </div>
                    <p
                      className="font-display truncate text-lg font-black"
                      style={{ color: preset.style.activeColor }}
                    >
                      {preset.sampleWords[0]} {preset.sampleWords[1]}
                    </p>
                    <p className="mt-1.5 text-xs font-bold text-white">{preset.name}</p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{preset.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={`/editor?preset=${encodeURIComponent(selectedId)}`}
                className="cosmic-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white"
              >
                <Play className="h-4 w-4 fill-white" />
                Open “{activePreset.name}” in Studio
              </Link>
              <Link
                href="/clips"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/40 hover:text-white"
              >
                Try AI Clip Finder
                <ArrowUpRight className="h-4 w-4 text-cyan-400" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
