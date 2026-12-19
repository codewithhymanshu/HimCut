"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Scissors,
  UploadCloud,
  Sparkles,
  Loader2,
  Flame,
  ArrowRight,
  FolderOpen,
  Globe,
} from "lucide-react";
import { HimCutLogo } from "@/components/HimCutLogo";
import {
  ACCEPTED_VIDEO_EXTENSIONS,
  SUPPORTED_LANGUAGES,
  type SupportedLanguageCode,
} from "@/lib/config";
import { extractAudioFromBlob } from "@/lib/audioExtractor";
import { cleanTranscriptWords } from "@/lib/transcriptCleaner";
import { findViralClips } from "@/lib/clipAnalyzer";
import { transliterateToHinglish } from "@/lib/hinglishTransliterator";
import { createEmptyProject, saveProject, saveProjectVideo } from "@/lib/localDb";
import { setPendingUpload } from "@/lib/pendingUpload";
import { formatTimecode, generateId } from "@/lib/utils";
import { startWhisperTranscription } from "@/lib/whisperClient";
import type { ClipCandidate, WordItem } from "@/types/studio";

export default function ClipFinderPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [language, setLanguage] = useState<SupportedLanguageCode>("hinglish");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState("");
  const [clips, setClips] = useState<ClipCandidate[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const analyzeFile = async (targetFile: File) => {
    setErrorMsg(null);
    setClips([]);
    setBusy(true);
    setProgress(5);
    setStatusMsg("Extracting audio locally in browser…");

    try {
      const extracted = await extractAudioFromBlob(targetFile, 80);
      setDuration(extracted.duration);
      setProgress(15);

      const langMeta =
        SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];

      await new Promise<void>((resolve, reject) => {
        startWhisperTranscription(
          {
            audio: extracted.samples16k,
            durationSec: extracted.duration,
            model: "onnx-community/whisper-small",
            language: langMeta.whisperCode,
          },
          (msg) => {
            if (msg.type === "status") {
              setStatusMsg(msg.message || "Loading Whisper AI…");
            } else if (msg.type === "progress") {
              setProgress(Math.min(82, 15 + Math.round((msg.progress ?? 0) * 0.67)));
              setStatusMsg(
                msg.file
                  ? `Caching model: ${msg.file} (${msg.progress ?? 0}%)`
                  : `Caching Whisper (${msg.progress ?? 0}%)…`
              );
            } else if (msg.type === "complete") {
              const rawChunks = msg.chunks ?? [];
              let cursor = 0;
              const words: WordItem[] = cleanTranscriptWords(
                rawChunks
                  .map((ch) => {
                    const raw = (ch.text || "").trim();
                    if (!raw) return null;
                    const text = langMeta.transliterate ? transliterateToHinglish(raw) : raw;
                    const s = typeof ch.timestamp?.[0] === "number" ? ch.timestamp[0] : cursor;
                    const e =
                      typeof ch.timestamp?.[1] === "number"
                        ? Math.max(s + 0.08, ch.timestamp[1])
                        : s + 0.35;
                    cursor = e;
                    return {
                      id: generateId("w"),
                      text,
                      start: Number(s.toFixed(3)),
                      end: Number(e.toFixed(3)),
                    } satisfies WordItem;
                  })
                  .filter((x): x is WordItem => Boolean(x)),
                extracted.samples16k,
                16000
              );

              setProgress(92);
              setStatusMsg("Ranking top high-retention viral moments…");
              const ranked = findViralClips(words, extracted.duration);
              setClips(ranked);
              setProgress(100);
              setStatusMsg(
                ranked.length > 0
                  ? `Found ${ranked.length} viral clip candidates`
                  : "No speech segments found. Try a different language or Auto-Detect."
              );
              resolve();
            } else if (msg.type === "error") {
              reject(new Error(msg.message || "Whisper transcription failed."));
            }
          }
        );
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not analyze video.");
    } finally {
      setBusy(false);
    }
  };

  const openClipInStudio = async (clip: ClipCandidate) => {
    if (!file) return;
    const proj = createEmptyProject({
      title: `Clip: ${clip.title}`,
      videoFileName: file.name,
      videoMimeType: file.type || "video/mp4",
      videoSize: file.size,
      duration: clip.duration,
      trimStart: clip.start,
      trimEnd: clip.end,
      words: clip.words,
      hasVideoBlob: true,
    });

    setPendingUpload({
      projectId: proj.id,
      file,
      fileName: file.name,
      title: proj.title,
      initialWords: clip.words,
      trimStart: clip.start,
      trimEnd: clip.end,
    });

    await Promise.all([
      saveProject(proj).catch(() => {}),
      saveProjectVideo(proj.id, file, file.name).catch(() => {}),
    ]);

    router.push(`/editor?project=${encodeURIComponent(proj.id)}`);
  };

  return (
    <main className="min-h-screen bg-[#05050A] pb-20">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05050A]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link href="/" className="transition hover:opacity-85">
            <HimCutLogo size="md" />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/40"
            >
              <FolderOpen className="h-3.5 w-3.5 text-cyan-400" />
              My Projects
            </Link>
            <Link
              href="/editor"
              className="cosmic-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
            >
              Open Studio
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
        <div className="text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1 text-xs font-bold text-violet-200">
            <Scissors className="h-3.5 w-3.5" />
            100% Free AI Viral Clip Finder
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white sm:text-5xl">
            Turn Long Videos Into <span className="accent-text">Viral Shorts</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400 sm:text-base">
            Transcribes locally with Whisper WebAssembly/WebGPU, scores speech density, hook phrases &amp; pause boundaries, and opens the top 3–5 moments directly inside HimCut Studio.
          </p>
        </div>

        {/* Upload Dropzone Card */}
        <div className="glass-panel-strong mt-10 rounded-3xl p-6 sm:p-8">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_VIDEO_EXTENSIONS}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFile(f);
                setClips([]);
              }
            }}
          />

          <div
            onClick={() => !busy && inputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-10 text-center transition hover:border-cyan-400/50"
          >
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
              <UploadCloud className="h-7 w-7" />
            </div>
            <p className="font-display text-lg font-bold text-white">
              {file ? file.name : "Upload podcast, interview, or YouTube video"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              MP4, MOV, WebM, MKV • Stays private in your browser • Zero limits
            </p>
          </div>

          <div className="mt-5 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-cyan-400" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguageCode)}
                className="rounded-xl border border-white/10 bg-[#0a0c15] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400/50"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#0a0c15]">
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={!file || busy}
              onClick={() => file && analyzeFile(file)}
              className="cosmic-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white disabled:opacity-45"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Locally…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Find Viral Clips Free
                </>
              )}
            </button>
          </div>

          {(busy || statusMsg) && (
            <div className="mt-4 rounded-xl border border-white/10 bg-black/40 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-cyan-200">{statusMsg}</span>
                <span className="font-mono font-bold text-white">{progress}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Ranked Viral Clip Results */}
        {clips.length > 0 && (
          <div className="mt-10 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">
                Top {clips.length} Ranked Clips
              </h2>
              <span className="text-xs text-slate-400">
                Source duration: {formatTimecode(duration)}
              </span>
            </div>

            {clips.map((clip, idx) => (
              <div
                key={clip.id}
                className="glass-panel flex flex-col justify-between gap-4 rounded-3xl p-5 transition hover:border-cyan-400/45 sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500/20 to-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/30">
                      <Flame className="h-3 w-3" />
                      #{idx + 1} · {clip.score}/99 Score
                    </span>
                    <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                      {formatTimecode(clip.start)} → {formatTimecode(clip.end)} ({Math.round(clip.duration)}s)
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white">“{clip.hookText}…”</p>
                  <div className="flex flex-wrap gap-1.5">
                    {clip.reasons.map((r) => (
                      <span
                        key={r}
                        className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[10px] text-slate-300"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openClipInStudio(clip)}
                  className="cosmic-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
                >
                  Trim &amp; Open in HimCut Studio
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
