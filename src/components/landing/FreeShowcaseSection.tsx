"use client";

import React from "react";
import Link from "next/link";
import {
  Infinity as InfinityIcon,
  ShieldCheck,
  Sparkles,
  Layers,
  AudioLines,
  FileText,
  ArrowRight,
  LockOpen,
} from "lucide-react";

const BENTO_FEATURES = [
  {
    title: "Unlimited Minutes & Unlimited Exports",
    desc: "No daily caps, no minute meters, no queued credits. Caption 100 videos today or 10,000 this year.",
    icon: InfinityIcon,
    span: "lg:col-span-2",
    accent: "text-cyan-300 bg-cyan-500/15 border-cyan-400/25",
  },
  {
    title: "Zero Watermarks at 4K 60fps",
    desc: "720p, 1080p Full HD, 2K Quad HD & 4K Ultra HD MP4 downloads — 100% clean frames forever.",
    icon: Sparkles,
    span: "lg:col-span-1",
    accent: "text-violet-300 bg-violet-500/15 border-violet-400/25",
  },
  {
    title: "100% Browser-Private AI",
    desc: "Whisper WebGPU/WASM + MediaPipe + ffmpeg.wasm execute directly on your device. Raw footage never uploads anywhere.",
    icon: ShieldCheck,
    span: "lg:col-span-1",
    accent: "text-emerald-300 bg-emerald-500/15 border-emerald-400/25",
  },
  {
    title: "All 40+ Viral Presets, 50+ Fonts & 3D Depth Masking",
    desc: "Liquid Gold, Cosmic Gold, Cyan Rise, Crimson Script, Neon Pulse, Comic Pop & behind-speaker depth masking unlocked.",
    icon: Layers,
    span: "lg:col-span-1",
    accent: "text-fuchsia-300 bg-fuchsia-500/15 border-fuchsia-400/25",
  },
  {
    title: "Word-Synced SFX, Voice Enhancer & Relight",
    desc: "Procedural Web Audio sound design, vocal EQ/compressor mastering, and studio color grading included free.",
    icon: AudioLines,
    span: "lg:col-span-1",
    accent: "text-amber-300 bg-amber-500/15 border-amber-400/25",
  },
];

export function FreeShowcaseSection() {
  return (
    <section id="why-free" className="relative px-4 py-20 sm:px-6 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-[36px] border border-cyan-400/20 bg-gradient-to-b from-[#0d1020]/95 via-[#090a14]/95 to-[#05050a] p-7 shadow-[0_32px_100px_rgba(0,0,0,0.65)] sm:p-12">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.22),rgba(124,58,237,0.18)_55%,transparent_75%)] blur-3xl" />

          <div className="relative z-10 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-bold text-emerald-300">
              <LockOpen className="h-3.5 w-3.5" />
              All Pro Tools Unlocked By Default
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Everything Unlocked on HimCut. <span className="accent-text">₹0 Forever.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
              Why charge creators for processing power their own browser already has? HimCut puts every studio engine directly in your hands — no paywalls, no login walls, no hidden fees.
            </p>
          </div>

          {/* Cosmic Bento Grid */}
          <div className="relative z-10 mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {BENTO_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`glass-panel rounded-3xl p-6 transition hover:border-cyan-400/40 ${item.span}`}
                >
                  <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl border ${item.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Included badge row + Big CTA */}
          <div className="relative z-10 mt-10 flex flex-col items-center justify-between gap-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:flex-row sm:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Free SRT &amp; VTT Subtitle Downloads</p>
                <p className="text-xs text-slate-400">Import existing subtitles or export clean timecoded tracks anytime.</p>
              </div>
            </div>
            <Link
              href="/editor"
              className="cosmic-btn inline-flex shrink-0 items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold text-white sm:text-base"
            >
              Launch HimCut Studio Free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
