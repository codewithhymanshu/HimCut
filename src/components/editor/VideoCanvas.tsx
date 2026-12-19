"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  UploadCloud,
  Volume2,
  VolumeX,
  Sparkles,
  Maximize2,
  Minimize2,
  Move,
  Loader2,
} from "lucide-react";
import { ASPECT_RATIOS, ACCEPTED_VIDEO_EXTENSIONS } from "@/lib/config";
import { useEditorStore } from "@/store/useEditorStore";
import { renderCaptionsOnCanvas } from "@/lib/captionRenderer";
import { buildCanvasFilter, drawRelightOverlays } from "@/lib/relightPresets";
import {
  drawForegroundSubjectCutout,
  getDepthSegmenter,
  getLatestSubjectBounds,
} from "@/lib/depthMasker";
import {
  ensureDepthFontsLoaded,
  renderDepth3DComposite,
} from "@/lib/depth3DEngine";
import { buildVoiceEnhancerChain, type VoiceEnhancerNodes } from "@/lib/voiceEnhancer";
import { playSfxPreview } from "@/lib/sfxEngine";
import { clamp, formatTimecode, cn } from "@/lib/utils";

interface VideoCanvasProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onUploadFile: (file: File) => void;
  onLoadDemo: () => void;
  demoLoading: boolean;
  onDepthStatus: (msg: string) => void;
}

export function VideoCanvas({
  videoRef,
  onUploadFile,
  onLoadDemo,
  demoLoading,
  onDepthStatus,
}: VideoCanvasProps) {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const videoUrl = useEditorStore((s) => s.videoUrl);
  const style = useEditorStore((s) => s.style);
  const updateStyle = useEditorStore((s) => s.updateStyle);
  const depthMask = useEditorStore((s) => s.depthMask);
  const depthStudioActive = useEditorStore((s) => s.depthStudio.active);
  const audio = useEditorStore((s) => s.audio);
  const updateAudio = useEditorStore((s) => s.updateAudio);
  const crop = useEditorStore((s) => s.crop);
  const updateCrop = useEditorStore((s) => s.updateCrop);
  const showSafeZone = useEditorStore((s) => s.showSafeZone);
  const duration = useEditorStore((s) => s.duration);
  const currentTime = useEditorStore((s) => s.currentTime);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    mode: "caption" | "crop";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, mode: "caption", startX: 0, startY: 0, origX: 50, origY: 72 });

  const segmenterRef = useRef<Awaited<ReturnType<typeof getDepthSegmenter>>>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const enhancerRef = useRef<VoiceEnhancerNodes | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const lastSfxWordRef = useRef<string | null>(null);

  const [muted, setMuted] = useState(false);
  const [draggingOver, setDraggingOver] = useState(false);
  const [dragHint, setDragHint] = useState(false);

  const dims = ASPECT_RATIOS[aspectRatio];

  // Load local MediaPipe Segmenter & 3D Depth Studio fonts cleanly
  useEffect(() => {
    ensureDepthFontsLoaded();
  }, []);

  useEffect(() => {
    if (
      !depthMask.enabled &&
      !depthStudioActive &&
      !depthMask.showMaskPreview
    ) {
      return;
    }
    let cancelled = false;
    const variant = aspectRatio === "16:9" ? "landscape" : "portrait";
    getDepthSegmenter(
      (msg) => {
        if (!cancelled) onDepthStatus(msg);
      },
      variant
    ).then((inst) => {
      if (!cancelled) segmenterRef.current = inst;
    });
    return () => {
      cancelled = true;
    };
  }, [depthMask.enabled, depthMask.layerOrder, depthMask.showMaskPreview, depthStudioActive, aspectRatio, onDepthStatus]);

  // Wire Web Audio Voice Enhancer chain cleanly once per video element
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    const ensureAudioGraph = () => {
      if (sourceNodeRef.current) return;
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        const src = ctx.createMediaElementSource(video);
        const enh = buildVoiceEnhancerChain(
          ctx,
          audio.voiceEnhancerStrength,
          audio.voiceEnhancerEnabled
        );
        const gain = ctx.createGain();
        gain.gain.value = muted ? 0 : Math.max(0, Math.min(1.5, audio.masterVolume / 100));

        src.connect(enh.input);
        enh.output.connect(gain);
        gain.connect(ctx.destination);

        audioCtxRef.current = ctx;
        sourceNodeRef.current = src;
        enhancerRef.current = enh;
        masterGainRef.current = gain;
      } catch {
        // Element may already have a connected source node
      }
    };

    const onPlayResume = () => {
      ensureAudioGraph();
      if (audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
    };

    video.addEventListener("play", onPlayResume);
    return () => {
      video.removeEventListener("play", onPlayResume);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoUrl]);

  // Live update Voice Enhancer & Master Volume parameters
  useEffect(() => {
    enhancerRef.current?.updateStrength(
      audio.voiceEnhancerStrength,
      audio.voiceEnhancerEnabled
    );
    if (masterGainRef.current) {
      masterGainRef.current.gain.value = muted
        ? 0
        : Math.max(0, Math.min(1.5, audio.masterVolume / 100));
    }
  }, [audio.voiceEnhancerEnabled, audio.voiceEnhancerStrength, audio.masterVolume, muted]);

  // Real-time 60fps deterministic canvas rendering loop (reads live store snapshot to avoid tearing down rAF)
  useEffect(() => {
    let rafId = 0;
    let lastSyncMs = 0;

    if (!bgCanvasRef.current) {
      bgCanvasRef.current = document.createElement("canvas");
    }

    const renderFrame = (nowMs: number) => {
      const state = useEditorStore.getState();
      const liveDims = ASPECT_RATIOS[state.aspectRatio];
      const canvas = canvasRef.current;
      const bgCanvas = bgCanvasRef.current!;
      const video = videoRef.current;

      if (canvas) {
        const previewScale = 0.65;
        const w = Math.round(liveDims.width * previewScale);
        const h = Math.round(liveDims.height * previewScale);

        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        if (bgCanvas.width !== w || bgCanvas.height !== h) {
          bgCanvas.width = w;
          bgCanvas.height = h;
        }

        const ctx = canvas.getContext("2d")!;
        const bCtx = bgCanvas.getContext("2d")!;

        // Layer 1: Background + Video + Crop + Relight
        bCtx.fillStyle = "#05050A";
        bCtx.fillRect(0, 0, w, h);

        if (video && video.readyState >= 2) {
          const vw = video.videoWidth || w;
          const vh = video.videoHeight || h;
          const vRatio = vw / vh;
          const cRatio = w / h;

          let drawW = w;
          let drawH = h;
          if (state.crop.mode === "cover") {
            if (vRatio > cRatio) {
              drawH = h * state.crop.zoom;
              drawW = drawH * vRatio;
            } else {
              drawW = w * state.crop.zoom;
              drawH = drawW / vRatio;
            }
          } else {
            if (vRatio > cRatio) {
              drawW = w * state.crop.zoom;
              drawH = drawW / vRatio;
            } else {
              drawH = h * state.crop.zoom;
              drawW = drawH * vRatio;
            }
          }

          const maxOffX = Math.abs(drawW - w) / 2;
          const maxOffY = Math.abs(drawH - h) / 2;
          const dx = (w - drawW) / 2 + (state.crop.offsetX / 100) * Math.max(maxOffX, w * 0.15);
          const dy = (h - drawH) / 2 + (state.crop.offsetY / 100) * Math.max(maxOffY, h * 0.15);

          bCtx.save();
          bCtx.filter = buildCanvasFilter(state.relight);
          bCtx.drawImage(video, dx, dy, drawW, drawH);
          bCtx.restore();
          drawRelightOverlays(bCtx, w, h, state.relight);
        }

        const t = video && video.readyState >= 2 ? video.currentTime : state.currentTime;

        // Real-time word-synced SFX trigger while playing
        if (video && !video.paused && !muted && state.audio.sfxVolume > 0) {
          const hit = state.words.find(
            (wd) => wd.sfx && t >= wd.start && t <= wd.start + 0.08
          );
          if (hit && hit.sfx && lastSfxWordRef.current !== hit.id) {
            lastSfxWordRef.current = hit.id;
            playSfxPreview(hit.sfx, state.audio.sfxVolume / 100);
          } else if (!hit) {
            lastSfxWordRef.current = null;
          }
        }

        // 4-Stage Dual-Layer 3D Depth Studio Engine (identical to MP4 export!)
        if (state.depthStudio.active && video && video.readyState >= 2) {
          renderDepth3DComposite(
            ctx,
            bgCanvas,
            w,
            h,
            state.words,
            state.depthStudio,
            state.depthMask,
            segmenterRef.current,
            t,
            nowMs,
            state.style.wordsPerLine
          );
        } else {
          ctx.drawImage(bgCanvas, 0, 0);

          if (
            state.depthMask.enabled &&
            (state.depthMask.layerOrder === "behind" || state.depthMask.showMaskPreview) &&
            segmenterRef.current &&
            video &&
            video.readyState >= 2
          ) {
            const prevBounds = getLatestSubjectBounds();
            const autoPos =
              state.depthMask.autoPosition &&
              state.depthMask.layerOrder === "behind" &&
              prevBounds.found
                ? {
                    xPct: Math.round(clamp(prevBounds.centerX * 100, 30, 70)),
                    yPct: prevBounds.recommendedPosY,
                    scaleMult: prevBounds.recommendedScale,
                  }
                : undefined;

            renderCaptionsOnCanvas(ctx, w, h, state.words, state.style, t, autoPos);
            drawForegroundSubjectCutout(
              ctx,
              bgCanvas,
              w,
              h,
              segmenterRef.current,
              state.depthMask,
              nowMs
            );
          } else {
            renderCaptionsOnCanvas(ctx, w, h, state.words, state.style, t);
          }
        }

        // Throttle store timecode sync (~30Hz) while canvas renders at full 60fps
        if (video && !video.paused && nowMs - lastSyncMs > 32) {
          lastSyncMs = nowMs;
          state.setCurrentTime(video.currentTime);
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [muted, videoRef]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || !videoUrl) return;
    if (v.paused) {
      v.play().catch(() => {});
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const stepFrame = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    setIsPlaying(false);
    const next = clamp(v.currentTime + delta, 0, v.duration || duration);
    v.currentTime = next;
    setCurrentTime(next);
  };

  // Pointer drag on canvas -> drag caption position OR Shift+drag to pan crop
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!videoUrl) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const mode = e.shiftKey ? "crop" : "caption";
    dragStateRef.current = {
      active: true,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: mode === "caption" ? style.positionX : crop.offsetX,
      origY: mode === "caption" ? style.positionY : crop.offsetY,
    };
    setDragHint(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragStateRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragStateRef.current.startY) / rect.height) * 100;

    if (dragStateRef.current.mode === "caption") {
      updateStyle({
        positionX: Math.round(clamp(dragStateRef.current.origX + dxPct, 10, 90)),
        positionY: Math.round(clamp(dragStateRef.current.origY + dyPct, 8, 92)),
      });
    } else {
      updateCrop({
        offsetX: Math.round(clamp(dragStateRef.current.origX + dxPct * 1.4, -100, 100)),
        offsetY: Math.round(clamp(dragStateRef.current.origY + dyPct * 1.4, -100, 100)),
      });
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
    setDragHint(false);
  };

  return (
    <section
      className="relative flex h-full flex-col overflow-hidden bg-[#04040a]"
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={() => setDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onUploadFile(file);
      }}
    >
      {/* Hidden source video element driving frames & audio */}
      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          playsInline
          crossOrigin="anonymous"
          className="hidden"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.duration && Number.isFinite(v.duration)) {
              useEditorStore.getState().setDuration(v.duration);
            }
          }}
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
        />
      )}

      {/* Stage Area */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-6">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.06),transparent_65%)]" />

        {!videoUrl ? (
          <div
            className={cn(
              "glass-panel flex max-w-md flex-col items-center rounded-3xl border-dashed p-8 text-center transition",
              draggingOver ? "border-cyan-400 bg-cyan-500/10" : "border-white/15"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_VIDEO_EXTENSIONS}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadFile(file);
              }}
            />
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <UploadCloud className="h-7 w-7" />
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              Drop a video into HimCut Studio
            </h3>
            <p className="mt-1.5 text-xs text-slate-400">
              MP4, MOV, WebM, MKV • Stays 100% locally in your browser.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="cosmic-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
              >
                <UploadCloud className="h-4 w-4" />
                Choose Video
              </button>
              <button
                type="button"
                disabled={demoLoading}
                onClick={onLoadDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-60"
              >
                {demoLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Demo (~11s)…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Load Demo Video
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div
            className="relative flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
            style={{
              aspectRatio: `${dims.width} / ${dims.height}`,
              height: aspectRatio === "16:9" ? "auto" : "100%",
              width: aspectRatio === "16:9" ? "100%" : "auto",
            }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="h-full w-full cursor-move object-contain"
              title="Drag to move caption • Shift+Drag to pan crop"
            />

            {/* Drag indicator */}
            {dragHint && (
              <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold text-cyan-300 backdrop-blur-md">
                <Move className="h-3 w-3" />
                {dragStateRef.current.mode === "caption"
                  ? `Caption (${style.positionX}%, ${style.positionY}%)`
                  : `Crop (${crop.offsetX}%, ${crop.offsetY}%)`}
              </div>
            )}

            {/* Safe-Zone Guide Overlay (NEVER burned into exported MP4) */}
            {showSafeZone && (
              <div className="pointer-events-none absolute inset-0 z-20">
                <div className="absolute inset-x-0 top-0 h-[10%] border-b border-dashed border-amber-400/60 bg-amber-500/10" />
                <div className="absolute inset-x-0 bottom-0 h-[20%] border-t border-dashed border-amber-400/60 bg-amber-500/10" />
                <div className="absolute bottom-[20%] right-0 top-[42%] w-[16%] border-l border-dashed border-amber-400/60 bg-amber-500/10" />
                <span className="absolute left-2 top-2 rounded bg-amber-500/80 px-1.5 py-0.5 text-[9px] font-bold text-black">
                  SAFE ZONE GUIDE (PREVIEW ONLY)
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Transport Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-t border-white/10 bg-[#080912] px-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => stepFrame(-1 / 30)}
            disabled={!videoUrl}
            aria-label="Step back 1 frame"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            disabled={!videoUrl}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-cyan-500 to-violet-600 text-white shadow-[0_0_16px_rgba(6,182,212,0.4)] transition hover:brightness-110 disabled:opacity-35"
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-white" /> : <Play className="ml-0.5 h-4 w-4 fill-white" />}
          </button>
          <button
            type="button"
            onClick={() => stepFrame(1 / 30)}
            disabled={!videoUrl}
            aria-label="Step forward 1 frame"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          >
            <SkipForward className="h-4 w-4" />
          </button>

          <span className="ml-2 font-mono text-xs text-slate-200">
            {formatTimecode(currentTime, true)}{" "}
            <span className="text-slate-500">/ {formatTimecode(duration, true)}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateCrop({ mode: crop.mode === "cover" ? "contain" : "cover" })}
            disabled={!videoUrl}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:text-white disabled:opacity-35"
            title="Toggle Fill vs Fit crop"
          >
            {crop.mode === "cover" ? (
              <>
                <Maximize2 className="h-3 w-3 text-cyan-400" />
                Fill
              </>
            ) : (
              <>
                <Minimize2 className="h-3 w-3 text-violet-400" />
                Fit
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (!next && audio.masterVolume === 0) updateAudio({ masterVolume: 100 });
            }}
            aria-label={muted ? "Unmute" : "Mute"}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {videoUrl && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hidden rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:border-cyan-400/40 hover:text-white sm:inline-flex"
            >
              Replace Video
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_VIDEO_EXTENSIONS}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
            }}
          />
        </div>
      </div>
    </section>
  );
}
