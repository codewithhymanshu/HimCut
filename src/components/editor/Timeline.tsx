"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Play, Pause, ZoomIn, ZoomOut, Volume2 } from "lucide-react";
import { useEditorStore } from "@/store/useEditorStore";
import { clamp, formatTimecode, cn } from "@/lib/utils";
import { playSfxPreview } from "@/lib/sfxEngine";

interface TimelineProps {
  onSeek: (time: number) => void;
  onTogglePlay: () => void;
}

export function Timeline({ onSeek, onTogglePlay }: TimelineProps) {
  const duration = useEditorStore((s) => s.duration);
  const currentTime = useEditorStore((s) => s.currentTime);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const timelineZoom = useEditorStore((s) => s.timelineZoom);
  const setTimelineZoom = useEditorStore((s) => s.setTimelineZoom);
  const words = useEditorStore((s) => s.words);
  const selectedWordId = useEditorStore((s) => s.selectedWordId);
  const setSelectedWordId = useEditorStore((s) => s.setSelectedWordId);
  const updateWord = useEditorStore((s) => s.updateWord);
  const waveformPeaks = useEditorStore((s) => s.waveformPeaks);
  const sfxVolume = useEditorStore((s) => s.audio.sfxVolume);

  const trackRef = useRef<HTMLDivElement>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    wordId: string;
    mode: "move" | "resize-start" | "resize-end";
    startClientX: number;
    origStart: number;
    origEnd: number;
  } | null>(null);

  const effectiveDuration = Math.max(duration || 10, words.length ? words[words.length - 1].end + 1 : 10);
  const pxPerSec = 72 * timelineZoom;
  const trackWidth = Math.max(640, Math.round(effectiveDuration * pxPerSec));

  // Ruler tick marks
  const ticks = useMemo(() => {
    const step = timelineZoom >= 1.8 ? 0.5 : timelineZoom >= 1 ? 1 : 2;
    const out: number[] = [];
    for (let t = 0; t <= effectiveDuration; t += step) {
      out.push(Number(t.toFixed(1)));
    }
    return out;
  }, [effectiveDuration, timelineZoom]);

  // Draw audio waveform on canvas
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = trackWidth;
    const h = 42;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const peaks = waveformPeaks.length ? waveformPeaks : Array.from({ length: 120 }, (_, i) => 0.14 + Math.abs(Math.sin(i * 0.45)) * 0.25);
    const barGap = w / peaks.length;
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "rgba(6, 182, 212, 0.7)");
    grad.addColorStop(0.5, "rgba(99, 102, 241, 0.75)");
    grad.addColorStop(1, "rgba(124, 58, 237, 0.7)");
    ctx.fillStyle = grad;

    const midY = h / 2;
    peaks.forEach((p, idx) => {
      const barH = Math.max(2, p * (h - 8));
      const x = idx * barGap;
      ctx.beginPath();
      ctx.roundRect(x, midY - barH / 2, Math.max(1.5, barGap * 0.62), barH, 1.5);
      ctx.fill();
    });
  }, [waveformPeaks, trackWidth]);

  const handleRulerPointer = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clamp(e.clientX - rect.left, 0, trackWidth);
    onSeek((x / trackWidth) * effectiveDuration);
  };

  const startBlockDrag = (
    e: React.PointerEvent,
    wordId: string,
    mode: "move" | "resize-start" | "resize-end",
    origStart: number,
    origEnd: number
  ) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedWordId(wordId);
    dragRef.current = { wordId, mode, startClientX: e.clientX, origStart, origEnd };
  };

  const onBlockMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const { wordId, mode, startClientX, origStart, origEnd } = dragRef.current;
    const dt = (e.clientX - startClientX) / pxPerSec;

    if (mode === "move") {
      const span = origEnd - origStart;
      const nextStart = clamp(origStart + dt, 0, Math.max(0, effectiveDuration - span));
      updateWord(wordId, {
        start: Number(nextStart.toFixed(2)),
        end: Number((nextStart + span).toFixed(2)),
      });
    } else if (mode === "resize-start") {
      const nextStart = clamp(origStart + dt, 0, origEnd - 0.12);
      updateWord(wordId, { start: Number(nextStart.toFixed(2)) });
    } else {
      const nextEnd = clamp(origEnd + dt, origStart + 0.12, effectiveDuration);
      updateWord(wordId, { end: Number(nextEnd.toFixed(2)) });
    }
  };

  const endBlockDrag = () => {
    dragRef.current = null;
  };

  const playheadX = clamp((currentTime / effectiveDuration) * trackWidth, 0, trackWidth);
  const sfxWords = words.filter((w) => Boolean(w.sfx));

  return (
    <section className="glass-panel-strong flex h-[176px] shrink-0 flex-col overflow-hidden border-x-0 border-b-0 border-t border-white/10">
      {/* Timeline Toolbar */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/10 bg-[#080912] px-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10 text-white transition hover:bg-cyan-500/30"
            aria-label={isPlaying ? "Pause timeline" : "Play timeline"}
          >
            {isPlaying ? <Pause className="h-3 w-3 fill-white" /> : <Play className="ml-0.5 h-3 w-3 fill-white" />}
          </button>
          <span className="font-mono text-[11px] font-semibold text-cyan-300">
            {formatTimecode(currentTime, true)}
          </span>
          <span className="hidden text-[10px] text-slate-500 sm:inline">
            Space: Play • Ctrl+Z/Y: Undo/Redo • ←/→: Scrub
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTimelineZoom(clamp(Number((timelineZoom - 0.25).toFixed(2)), 0.5, 3))}
            aria-label="Zoom out timeline"
            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.1}
            value={timelineZoom}
            onChange={(e) => setTimelineZoom(parseFloat(e.target.value))}
            aria-label="Timeline zoom"
            className="h-1 w-20 cursor-pointer accent-cyan-400"
          />
          <button
            type="button"
            onClick={() => setTimelineZoom(clamp(Number((timelineZoom + 0.25).toFixed(2)), 0.5, 3))}
            aria-label="Zoom in timeline"
            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Track Labels + Scrollable Multi-Track Area */}
      <div className="flex flex-1 overflow-hidden">
        <div className="hidden w-24 shrink-0 flex-col border-r border-white/10 bg-[#070810] text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:flex">
          <div className="h-6 border-b border-white/[0.06]" />
          <div className="flex h-10 items-center px-2.5">Captions</div>
          <div className="flex h-7 items-center gap-1 px-2.5 text-violet-300">
            <Volume2 className="h-3 w-3" /> SFX
          </div>
          <div className="flex flex-1 items-center px-2.5 text-cyan-300/80">Waveform</div>
        </div>

        <div ref={trackRef} className="relative flex-1 overflow-x-auto overflow-y-hidden bg-[#05050a]">
          <div className="relative h-full" style={{ width: `${trackWidth}px` }}>
            {/* Time Ruler */}
            <div
              onClick={handleRulerPointer}
              className="relative h-6 cursor-pointer border-b border-white/[0.08] bg-[#0a0c16]"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  className="absolute top-0 flex h-full flex-col justify-end border-l border-white/15 pl-1"
                  style={{ left: `${(t / effectiveDuration) * trackWidth}px` }}
                >
                  <span className="pb-0.5 font-mono text-[9px] text-slate-500">
                    {formatTimecode(t)}
                  </span>
                </div>
              ))}
            </div>

            {/* Track 1: Draggable / Resizable Caption Word Blocks */}
            <div className="relative h-10 border-b border-white/[0.06] bg-white/[0.015]">
              {words.map((w) => {
                const left = (w.start / effectiveDuration) * trackWidth;
                const width = Math.max(22, ((w.end - w.start) / effectiveDuration) * trackWidth);
                const selected = selectedWordId === w.id;
                return (
                  <div
                    key={w.id}
                    onPointerDown={(e) => startBlockDrag(e, w.id, "move", w.start, w.end)}
                    onPointerMove={onBlockMove}
                    onPointerUp={endBlockDrag}
                    onPointerCancel={endBlockDrag}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={cn(
                      "group absolute top-1.5 flex h-7 cursor-grab select-none items-center overflow-hidden rounded-md border px-1.5 text-[10px] font-semibold active:cursor-grabbing",
                      selected
                        ? "border-cyan-300 bg-cyan-500/35 text-white shadow-[0_0_14px_rgba(6,182,212,0.4)]"
                        : w.emphasized
                          ? "border-violet-400/50 bg-violet-500/25 text-violet-100"
                          : "border-white/15 bg-white/[0.09] text-slate-200 hover:border-cyan-400/50"
                    )}
                    title={`${w.text} (${formatTimecode(w.start, true)} - ${formatTimecode(w.end, true)})`}
                  >
                    {/* Left resize handle */}
                    <span
                      onPointerDown={(e) => startBlockDrag(e, w.id, "resize-start", w.start, w.end)}
                      className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize hover:bg-cyan-300/70"
                    />
                    <span className="truncate">{w.text}</span>
                    {/* Right resize handle */}
                    <span
                      onPointerDown={(e) => startBlockDrag(e, w.id, "resize-end", w.start, w.end)}
                      className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize hover:bg-cyan-300/70"
                    />
                  </div>
                );
              })}
            </div>

            {/* Track 2: SFX Markers */}
            <div className="relative h-7 border-b border-white/[0.06] bg-violet-950/10">
              {sfxWords.map((w) => {
                const left = (w.start / effectiveDuration) * trackWidth;
                return (
                  <button
                    key={`sfx-${w.id}`}
                    type="button"
                    onClick={() => {
                      if (w.sfx) playSfxPreview(w.sfx, Math.max(0.25, sfxVolume / 100));
                      onSeek(w.start);
                    }}
                    style={{ left: `${left}px` }}
                    title={`SFX: ${w.sfx} at ${formatTimecode(w.start, true)}`}
                    className="absolute top-1 inline-flex h-5 -translate-x-1/2 items-center gap-0.5 rounded-full border border-violet-400/60 bg-violet-500/30 px-1.5 text-[9px] font-bold uppercase text-violet-100 hover:bg-violet-500/50"
                  >
                    ● {w.sfx}
                  </button>
                );
              })}
            </div>

            {/* Track 3: Decoded Audio Waveform */}
            <div
              onClick={handleRulerPointer}
              className="relative flex h-[44px] cursor-pointer items-center"
            >
              <canvas ref={waveCanvasRef} className="h-[42px] w-full" />
            </div>

            {/* Live Playhead Line */}
            <div
              className="pointer-events-none absolute inset-y-0 z-20 w-[2px] bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]"
              style={{ left: `${playheadX}px` }}
            >
              <div className="absolute -left-[5px] top-0 h-3 w-3 rounded-b-sm bg-cyan-400" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
