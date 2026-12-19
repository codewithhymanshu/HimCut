"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  UploadCloud,
  Sparkles,
  Play,
  ArrowRight,
  ShieldCheck,
  Film,
  Layers,
  Scissors,
  Loader2,
} from "lucide-react";
import { ACCEPTED_VIDEO_EXTENSIONS, BRAND_NAME } from "@/lib/config";
import { createEmptyProject, saveProject, saveProjectVideo } from "@/lib/localDb";
import { setPendingUpload } from "@/lib/pendingUpload";
import { cn, formatBytes } from "@/lib/utils";

export function HeroDropzone() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [launching, setLaunching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const launchWithFile = async (file: File) => {
    setErrorMsg(null);
    setLaunching(true);
    try {
      const cleanName = file.name.replace(/\.[^.]+$/, "") || "HimCut Reel";
      const proj = createEmptyProject({
        title: cleanName,
        videoFileName: file.name,
        videoMimeType: file.type || "video/mp4",
        videoSize: file.size,
        hasVideoBlob: true,
      });

      // Pass immediately via memory bridge + persist in IndexedDB vault
      setPendingUpload({
        projectId: proj.id,
        file,
        fileName: file.name,
        autoTranscribe: true,
        title: cleanName,
      });

      await Promise.all([
        saveProject(proj).catch(() => {}),
        saveProjectVideo(proj.id, file, file.name).catch(() => {}),
      ]);

      router.push(`/editor?project=${encodeURIComponent(proj.id)}&autotranscribe=1`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load video file.");
      setLaunching(false);
    }
  };

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("video/") && !/\.(mp4|mov|webm|mkv)$/i.test(file.name)) {
      setErrorMsg("Please drop a valid MP4, MOV, WebM, or MKV video file.");
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFilePick(file);
    if (file && (file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv)$/i.test(file.name))) {
      launchWithFile(file);
    }
  };

  const handleDemoClip = () => {
    setLaunching(true);
    router.push("/editor?demo=1");
  };

  return (
    <section className="relative overflow-hidden px-4 pb-20 pt-10 sm:px-6 sm:pt-16 lg:pb-28">
      {/* Animated Cosmic Nebula Meshes & AI Core Globe */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="cosmic-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]" />
        <div className="animate-pulse-glow absolute left-1/2 top-[-140px] h-[540px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.28),rgba(124,58,237,0.18)_45%,transparent_72%)] blur-3xl" />
        <div className="absolute right-[-120px] top-[20%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.24),transparent_70%)] blur-3xl" />
        <div className="absolute left-[-120px] bottom-[8%] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.2),transparent_70%)] blur-3xl" />

        {/* Glowing 3D-style AI Core Orb */}
        <div className="animate-float-slow absolute right-[6%] top-[14%] hidden h-44 w-44 rounded-full border border-cyan-400/25 bg-[radial-gradient(circle_at_30%_28%,rgba(103,232,249,0.55),rgba(124,58,237,0.25)_48%,rgba(5,5,10,0.9)_82%)] shadow-[0_0_80px_rgba(6,182,212,0.28),inset_0_0_40px_rgba(124,58,237,0.45)] lg:block">
          <div className="absolute inset-4 rounded-full border border-white/15 [transform:rotateX(62deg)]" />
          <div className="absolute inset-6 rounded-full border border-cyan-300/30 [transform:rotateY(55deg)]" />
        </div>

        {/* Floating Glass Automation Cube Left */}
        <div className="animate-float-slow absolute left-[6%] top-[28%] hidden h-24 w-24 rotate-12 rounded-2xl border border-white/15 bg-white/[0.04] shadow-[0_0_40px_rgba(124,58,237,0.28)] backdrop-blur-md lg:flex lg:items-center lg:justify-center [animation-delay:1.4s]">
          <Layers className="h-9 w-9 text-cyan-300/80" />
        </div>

        {/* Floating Glass Cube Right Lower */}
        <div className="animate-float-slow absolute bottom-[18%] right-[9%] hidden h-20 w-20 -rotate-12 rounded-2xl border border-violet-400/25 bg-violet-500/10 shadow-[0_0_32px_rgba(124,58,237,0.3)] backdrop-blur-md lg:flex lg:items-center lg:justify-center [animation-delay:2.6s]">
          <Scissors className="h-8 w-8 text-violet-300/90" />
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-5xl text-center">
        {/* Top Pill Badge */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-cyan-200 shadow-[0_0_24px_rgba(6,182,212,0.18)]"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          100% Free Forever &nbsp;•&nbsp; Zero Login &nbsp;•&nbsp; Zero Watermark
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.06 }}
          className="font-display mx-auto max-w-4xl text-4xl font-extrabold uppercase leading-[1.03] tracking-tight sm:text-6xl lg:text-7xl"
        >
          <span className="chrome-text">The Future of</span>
          <br />
          <span className="text-white">AI Video Studio</span>
          <span className="mx-3 text-slate-600">—</span>
          <span className="accent-text">{BRAND_NAME}</span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.14 }}
          className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg"
        >
          Generate instant <span className="font-semibold text-white">Hinglish &amp; multilingual</span> animated captions,
          <span className="font-semibold text-cyan-300"> 3D behind-head depth masking</span>, word-synced SFX, and
          watermark-free <span className="font-semibold text-violet-300">4K 60fps MP4 exports</span> — 100% locally in your browser.
        </motion.p>

        {/* Functional Hero Dropzone Card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.22 }}
          className="mx-auto mt-10 max-w-2xl"
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => !launching && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !launching) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={cn(
              "glass-panel-strong group relative cursor-pointer overflow-hidden rounded-3xl p-7 text-center transition-all duration-200 sm:p-10",
              dragging
                ? "scale-[1.01] border-cyan-400 shadow-[0_0_55px_rgba(6,182,212,0.4)]"
                : "border-white/15 hover:border-cyan-400/50 hover:shadow-[0_0_48px_rgba(6,182,212,0.22)]"
            )}
          >
            {/* Inner glow rim */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(6,182,212,0.12),transparent_60%)]" />

            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED_VIDEO_EXTENSIONS}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                handleFilePick(file);
              }}
            />

            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/20 to-violet-600/25 shadow-[0_0_32px_rgba(6,182,212,0.28)] transition group-hover:scale-105">
                {launching ? (
                  <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
                ) : (
                  <UploadCloud className="h-8 w-8 text-cyan-300" />
                )}
              </div>

              {selectedFile ? (
                <>
                  <p className="font-display text-lg font-bold text-white">{selectedFile.name}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {formatBytes(selectedFile.size)} • Ready to load into HimCut Studio
                  </p>
                </>
              ) : (
                <>
                  <p className="font-display text-xl font-bold text-white sm:text-2xl">
                    Drop your video to start free
                  </p>
                  <p className="mt-1.5 text-sm text-slate-400">
                    Supports <span className="font-medium text-slate-200">MP4, MOV, WebM, MKV</span> • Zero upload limits • 100% browser-private
                  </p>
                </>
              )}

              {errorMsg && (
                <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                disabled={launching}
                onClick={(e) => {
                  e.stopPropagation();
                  if (selectedFile) {
                    launchWithFile(selectedFile);
                  } else {
                    inputRef.current?.click();
                  }
                }}
                className="cosmic-btn mt-6 inline-flex items-center gap-2.5 rounded-2xl px-7 py-3.5 text-sm font-bold text-white disabled:opacity-70 sm:text-base"
              >
                {launching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening HimCut Studio…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Auto-Caption with {BRAND_NAME}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-[11px] font-medium text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  No account required
                </span>
                <span className="inline-flex items-center gap-1">
                  <Film className="h-3.5 w-3.5 text-cyan-400" />
                  Watermark-free 4K
                </span>
                <span>Whisper AI + 3D Depth Mask</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Secondary CTAs */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.34 }}
          className="mt-6 flex flex-wrap items-center justify-center gap-3"
        >
          <Link
            href="/editor"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
          >
            Launch Empty Studio
          </Link>
          <button
            type="button"
            onClick={handleDemoClip}
            className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
          >
            <Play className="h-3.5 w-3.5 fill-cyan-300" />
            Try Sample Demo Clip
          </button>
          <a
            href="#presets"
            className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20"
          >
            Explore 40+ Presets
          </a>
        </motion.div>
      </div>
    </section>
  );
}
