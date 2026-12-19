"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Undo2,
  Redo2,
  Download,
  FileText,
  Smartphone,
  ShieldAlert,
  Check,
  FolderOpen,
  Scissors,
} from "lucide-react";
import { HimCutLogo } from "@/components/HimCutLogo";
import { ASPECT_RATIOS, type AspectRatioKey } from "@/lib/config";
import { useEditorStore } from "@/store/useEditorStore";
import { downloadTextFile, generateSRT, generateVTT } from "@/lib/subtitleExport";
import { cn } from "@/lib/utils";

interface TopBarProps {
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  savedLabel: string;
}

export function TopBar({ onUndo, onRedo, canUndo, canRedo, savedLabel }: TopBarProps) {
  const title = useEditorStore((s) => s.title);
  const setTitle = useEditorStore((s) => s.setTitle);
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const setAspectRatio = useEditorStore((s) => s.setAspectRatio);
  const showSafeZone = useEditorStore((s) => s.showSafeZone);
  const setShowSafeZone = useEditorStore((s) => s.setShowSafeZone);
  const setExportModalOpen = useEditorStore((s) => s.setExportModalOpen);
  const words = useEditorStore((s) => s.words);
  const wordsPerLine = useEditorStore((s) => s.style.wordsPerLine);

  const [srtMenuOpen, setSrtMenuOpen] = useState(false);

  const handleDownloadSrt = () => {
    const content = generateSRT(words, wordsPerLine);
    downloadTextFile("himcut-captions.srt", content, "text/plain;charset=utf-8");
    setSrtMenuOpen(false);
  };

  const handleDownloadVtt = () => {
    const content = generateVTT(words, wordsPerLine);
    downloadTextFile("himcut-captions.vtt", content, "text/vtt;charset=utf-8");
    setSrtMenuOpen(false);
  };

  return (
    <header className="glass-panel-strong relative z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-x-0 border-t-0 border-b border-white/10 px-3 sm:px-4">
      {/* Left: Logo + Project Title */}
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/" className="shrink-0 transition hover:opacity-85" title="Back to HimCut Home">
          <HimCutLogo size="sm" showWordmark={true} />
        </Link>
        <div className="hidden h-5 w-px bg-white/10 sm:block" />
        <div className="hidden min-w-0 flex-col sm:flex">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Project title"
            className="w-44 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-white outline-none transition hover:border-white/10 focus:border-cyan-400/50 focus:bg-white/[0.04] lg:w-56"
          />
          <span className="inline-flex items-center gap-1 px-1.5 text-[10px] text-emerald-400/90">
            <Check className="h-2.5 w-2.5" />
            {savedLabel}
          </span>
        </div>
      </div>

      {/* Center: Undo/Redo + Aspect Ratio + Safe Zone */}
      <div className="hidden items-center gap-2 lg:flex">
        <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.03] p-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Aspect Ratio Picker */}
        <div className="flex items-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.03] p-0.5">
          {(Object.keys(ASPECT_RATIOS) as AspectRatioKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setAspectRatio(key)}
              title={ASPECT_RATIOS[key].label}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                aspectRatio === key
                  ? "bg-gradient-to-r from-cyan-500/25 to-violet-500/30 text-cyan-200 shadow-[inset_0_0_0_1px_rgba(6,182,212,0.45)]"
                  : "text-slate-400 hover:text-white"
              )}
            >
              {ASPECT_RATIOS[key].short}
            </button>
          ))}
        </div>

        {/* Safe-Zone Toggle */}
        <button
          type="button"
          onClick={() => setShowSafeZone(!showSafeZone)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition",
            showSafeZone
              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
              : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
          )}
          title="Toggle Reels / Shorts UI safe-zone preview (never exported)"
        >
          {showSafeZone ? (
            <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <Smartphone className="h-3.5 w-3.5 text-slate-400" />
          )}
          Safe Zone
        </button>
      </div>

      {/* Right: Vault, Clips, Free SRT/VTT, Export MP4 */}
      <div className="flex items-center gap-2">
        <Link
          href="/clips"
          title="AI Clip Finder"
          className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-violet-400/40 hover:text-white xl:inline-flex"
        >
          <Scissors className="h-3.5 w-3.5 text-violet-400" />
          Clips
        </Link>
        <Link
          href="/projects"
          title="Local IndexedDB Projects Vault"
          className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-cyan-400/40 hover:text-white sm:inline-flex"
        >
          <FolderOpen className="h-3.5 w-3.5 text-cyan-400" />
          Vault
        </Link>

        {/* Free SRT/VTT button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setSrtMenuOpen((v) => !v)}
            disabled={words.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/45 hover:bg-white/[0.08] disabled:opacity-40"
          >
            <FileText className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Free SRT/VTT</span>
            <span className="sm:hidden">SRT</span>
          </button>

          {srtMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setSrtMenuOpen(false)}
              />
              <div className="glass-panel-strong absolute right-0 top-10 z-50 w-44 rounded-xl p-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-200"
                >
                  <span>Download .SRT</span>
                  <span className="text-[10px] text-emerald-400">FREE</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadVtt}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-200"
                >
                  <span>Download .VTT</span>
                  <span className="text-[10px] text-emerald-400">FREE</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Glowing Export MP4 (Free) */}
        <button
          type="button"
          onClick={() => setExportModalOpen(true)}
          className="cosmic-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export MP4 (Free)</span>
          <span className="sm:hidden">Export</span>
        </button>
      </div>
    </header>
  );
}
