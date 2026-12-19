"use client";

import React from "react";
import { Film, Upload, Wand2, Download } from "lucide-react";

const STEPS = [
  {
    step: "STEP 01",
    title: "Edit clips in your editor",
    desc: "Rough-cut your story in Premiere Pro, Final Cut, CapCut, or DaVinci Resolve — or drop raw phone footage straight in.",
    icon: Film,
    accent: "from-cyan-500/25 to-blue-500/10 text-cyan-300 border-cyan-400/25",
  },
  {
    step: "STEP 02",
    title: "Drop on HimCut — No Login",
    desc: "Instant free AI Hinglish & multilingual transcription runs locally via Whisper WebGPU/WASM with exact word timestamps.",
    icon: Upload,
    accent: "from-violet-500/25 to-indigo-500/10 text-violet-300 border-violet-400/25",
  },
  {
    step: "STEP 03",
    title: "Style font & 3D depth",
    desc: "Pick from 25+ viral presets, toggle MediaPipe 3D behind-speaker masking, attach word-synced SFX, and dial studio relight.",
    icon: Wand2,
    accent: "from-fuchsia-500/25 to-violet-500/10 text-fuchsia-300 border-fuchsia-400/25",
  },
  {
    step: "STEP 04",
    title: "Export Free in 4K 60fps",
    desc: "Deterministic ffmpeg.wasm renders H.264 + AAC MP4 with zero watermarks — plus instant free SRT & VTT subtitle downloads.",
    icon: Download,
    accent: "from-emerald-500/25 to-cyan-500/10 text-emerald-300 border-emerald-400/25",
  },
];

export function ProcessSection() {
  return (
    <section id="process" className="relative px-4 py-20 sm:px-6 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-14 flex flex-col items-center text-center">
          {/* Metallic 3D Chrome Star Visual */}
          <div className="animate-float-slow mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.22),rgba(6,182,212,0.12)_50%,rgba(5,5,10,0.9)_80%)] shadow-[0_0_50px_rgba(6,182,212,0.22)]">
            <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
              <defs>
                <linearGradient id="chromeStar" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="35%" stopColor="#A5B4FC" />
                  <stop offset="65%" stopColor="#06B6D4" />
                  <stop offset="100%" stopColor="#7C3AED" />
                </linearGradient>
              </defs>
              <path
                d="M32 2L38.8 25.2L62 32L38.8 38.8L32 62L25.2 38.8L2 32L25.2 25.2L32 2Z"
                fill="url(#chromeStar)"
              />
            </svg>
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-400">
            The Workflow
          </p>
          <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            From Complexity to <span className="chrome-text">Clarity</span>
          </h2>
          <p className="mt-3 max-w-2xl text-sm text-slate-400 sm:text-base">
            Four effortless steps from raw clip to scroll-stopping Reel — with zero accounts, zero cloud queues, and zero paywalls.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="glass-panel group relative overflow-hidden rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:border-cyan-400/40"
              >
                <div className="pointer-events-none absolute right-0 top-0 h-28 w-28 rounded-full bg-cyan-500/5 blur-2xl transition group-hover:bg-cyan-500/15" />
                <div className="mb-5 flex items-center justify-between">
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-bold tracking-widest text-slate-300">
                    {item.step}
                  </span>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl border bg-gradient-to-br ${item.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h3 className="font-display text-lg font-bold text-white">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
