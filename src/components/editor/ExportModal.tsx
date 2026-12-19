"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  FileText,
  Sparkles,
  CheckCircle2,
  XCircle,
  Loader2,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  StudioDialog,
  StudioDialogContent,
  StudioDialogTitle,
  StudioDialogDescription,
} from "@/components/ui/primitives";
import {
  ASPECT_RATIOS,
  EXPORT_RESOLUTIONS,
  type ExportResolutionId,
} from "@/lib/config";
import { useEditorStore } from "@/store/useEditorStore";
import {
  exportVideoToMp4,
  triggerBlobDownload,
  type ExportBitrateQuality,
  type ExportModeBadge,
  type ExportResult,
} from "@/lib/exportEngine";
import { downloadTextFile, generateSRT, generateVTT } from "@/lib/subtitleExport";
import { getOutputDimensions, cn } from "@/lib/utils";

type WakeLockSentinelLike = { release: () => Promise<void> };

export function ExportModal() {
  const open = useEditorStore((s) => s.exportModalOpen);
  const setOpen = useEditorStore((s) => s.setExportModalOpen);
  const videoBlob = useEditorStore((s) => s.videoBlob);
  const duration = useEditorStore((s) => s.duration);
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const words = useEditorStore((s) => s.words);
  const style = useEditorStore((s) => s.style);
  const depthMask = useEditorStore((s) => s.depthMask);
  const depthStudio = useEditorStore((s) => s.depthStudio);
  const audio = useEditorStore((s) => s.audio);
  const relight = useEditorStore((s) => s.relight);
  const crop = useEditorStore((s) => s.crop);
  const trimStart = useEditorStore((s) => s.trimStart);
  const trimEnd = useEditorStore((s) => s.trimEnd);

  // Smart default: 1080p Full HD • 30 FPS (Fast — Best for Reels/Shorts)
  const [resolution, setResolution] = useState<ExportResolutionId>("1080p");
  const [fps, setFps] = useState<30 | 60>(30);
  const [quality, setQuality] = useState<ExportBitrateQuality>("high");
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [frameInfo, setFrameInfo] = useState({ current: 0, total: 0, elapsed: 0, eta: 0 });
  const [modeBadge, setModeBadge] = useState<ExportModeBadge>("GPU Accelerated");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneResult, setDoneResult] = useState<ExportResult | null>(null);

  useEffect(() => {
    setModeBadge(typeof VideoEncoder !== "undefined" ? "GPU Accelerated" : "Native Recorder");
  }, []);

  const abortRef = useRef<AbortController | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  const baseDims = ASPECT_RATIOS[aspectRatio];
  const resCfg = EXPORT_RESOLUTIONS.find((r) => r.id === resolution) ?? EXPORT_RESOLUTIONS[1];
  const outDims = getOutputDimensions(baseDims.width, baseDims.height, resCfg.scale);

  const releaseWakeLock = async () => {
    try {
      await wakeLockRef.current?.release();
    } catch {
      // ignore
    } finally {
      wakeLockRef.current = null;
    }
  };

  const handleStartExport = async () => {
    if (!videoBlob || videoBlob.size === 0) {
      setErrorMsg("Please load a video clip in the studio before exporting MP4.");
      return;
    }

    setErrorMsg(null);
    setDoneResult(null);
    setExporting(true);
    setProgress(2);
    setFrameInfo({ current: 0, total: 0, elapsed: 0, eta: 0 });
    setStatusMsg("Starting hardware GPU export pipeline…");

    const controller = new AbortController();
    abortRef.current = controller;

    // Request Screen Wake Lock so laptops/phones stay awake mid-render
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock?.request) {
        wakeLockRef.current = await nav.wakeLock.request("screen");
      }
    } catch {
      // Wake Lock not supported or blocked
    }

    try {
      const result = await exportVideoToMp4({
        videoBlob,
        duration,
        aspectRatio,
        resolution,
        fps,
        quality,
        words,
        style,
        depthMask,
        depthStudio,
        audio,
        relight,
        crop,
        trimStart: trimStart > 0 ? trimStart : undefined,
        trimEnd: trimEnd > trimStart ? trimEnd : undefined,
        signal: controller.signal,
        onProgress: (p) => {
          setProgress(p.percent);
          setModeBadge(p.mode);
          setFrameInfo({
            current: p.currentFrame,
            total: p.totalFrames,
            elapsed: p.elapsedSec,
            eta: p.etaSec,
          });
          setStatusMsg(p.message);
        },
      });
      setDoneResult(result);
      triggerBlobDownload(result.blob, result.filename);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        setStatusMsg("Export cancelled.");
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Export failed in browser.");
      }
    } finally {
      await releaseWakeLock();
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  return (
    <StudioDialog
      open={open}
      onOpenChange={(next) => {
        if (!exporting) setOpen(next);
      }}
    >
      <StudioDialogContent>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3 w-3" />
            100% Free • Zero Watermark
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-200">
            <Zap className="h-3 w-3" />
            {modeBadge}
          </span>
        </div>

        <StudioDialogTitle>Export HimCut MP4</StudioDialogTitle>
        <StudioDialogDescription className="mt-1">
          10x faster hardware WebCodecs H.264 + AAC export with all 3D Depth captions, Voice Enhancer, Word-Synced SFX &amp; Relight intact.
        </StudioDialogDescription>

        {/* Resolution Picker */}
        <div className="mt-5 space-y-4">
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-300">
              Resolution{" "}
              <span className="ml-1 font-mono text-[11px] text-cyan-300">
                ({outDims.width} × {outDims.height})
              </span>
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EXPORT_RESOLUTIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={exporting}
                  onClick={() => setResolution(r.id)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-center transition disabled:opacity-50",
                    resolution === r.id
                      ? "border-cyan-400/70 bg-cyan-500/20 text-white shadow-[0_0_18px_rgba(6,182,212,0.22)]"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25"
                  )}
                >
                  <p className="text-xs font-bold">{r.label}</p>
                  <p className="text-[9px] font-semibold uppercase text-emerald-400">
                    {r.id === "1080p" ? "BEST" : "FREE"}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* FPS & Quality */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-300">Frame Rate</p>
              <div className="grid grid-cols-2 gap-2">
                {([30, 60] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    disabled={exporting}
                    onClick={() => setFps(rate)}
                    className={cn(
                      "rounded-xl border py-2 text-xs font-bold transition",
                      fps === rate
                        ? "border-violet-400/70 bg-violet-500/25 text-violet-100"
                        : "border-white/10 bg-white/[0.03] text-slate-300"
                    )}
                  >
                    {rate === 30 ? "30 FPS (Fast)" : "60 FPS"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-300">Bitrate Quality</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(["standard", "high", "ultra"] as ExportBitrateQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={exporting}
                    onClick={() => setQuality(q)}
                    className={cn(
                      "rounded-xl border py-2 text-[10px] font-bold capitalize transition",
                      quality === q
                        ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-100"
                        : "border-white/10 bg-white/[0.03] text-slate-300"
                    )}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Progress UI */}
          {(exporting || statusMsg) && (
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex min-w-0 items-center gap-2 font-medium text-cyan-200">
                  {exporting && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
                  {doneResult && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                  <span className="truncate">{statusMsg}</span>
                </span>
                <span className="shrink-0 font-mono font-bold text-white">{progress}%</span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-violet-500 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
                <span>
                  {frameInfo.total > 0
                    ? `Frame ${frameInfo.current} / ${frameInfo.total}`
                    : "Initializing…"}
                </span>
                <span>
                  Elapsed {frameInfo.elapsed}s
                  {exporting ? ` • ETA ~${frameInfo.eta}s` : ""}
                </span>
              </div>
              {exporting && (
                <p className="mt-2 text-[10px] text-amber-200/80">
                  Keep this tab open during export (screen wake lock active).
                </p>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={words.length === 0}
                onClick={() =>
                  downloadTextFile(
                    "himcut-captions.srt",
                    generateSRT(words, style.wordsPerLine),
                    "text/plain;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/40 disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5 text-cyan-400" />
                Free .SRT
              </button>
              <button
                type="button"
                disabled={words.length === 0}
                onClick={() =>
                  downloadTextFile(
                    "himcut-captions.vtt",
                    generateVTT(words, style.wordsPerLine),
                    "text/vtt;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/40 disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5 text-violet-400" />
                Free .VTT
              </button>
            </div>

            <div className="flex items-center gap-2">
              {exporting ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                >
                  Cancel Export
                </button>
              ) : (
                <>
                  {doneResult && (
                    <button
                      type="button"
                      onClick={() => triggerBlobDownload(doneResult.blob, doneResult.filename)}
                      className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Save Again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleStartExport}
                    disabled={!videoBlob}
                    className="cosmic-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-45"
                  >
                    {doneResult ? <Sparkles className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                    {doneResult ? "Export Again" : "Render & Download MP4"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </StudioDialogContent>
    </StudioDialog>
  );
}
