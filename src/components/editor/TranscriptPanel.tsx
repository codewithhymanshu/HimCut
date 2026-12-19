"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Upload,
  ClipboardPaste,
  Search,
  Volume2,
  Trash2,
  Scissors,
  Merge,
  SmilePlus,
  Highlighter,
  Loader2,
  Zap,
  Globe,
  Cpu,
  Mic,
  MicOff,
  Square,
  RefreshCw,
  Crown,
} from "lucide-react";
import {
  SUPPORTED_LANGUAGES,
  WHISPER_MODELS,
  type SupportedLanguageCode,
  type WhisperModelId,
} from "@/lib/config";
import { useEditorStore } from "@/store/useEditorStore";
import { SFX_OPTIONS, playSfxPreview } from "@/lib/sfxEngine";
import { parseSubtitlesToWords } from "@/lib/subtitleExport";
import { alignLyricsToVocalRegions } from "@/lib/audioExtractor";
import { buildDepthSegments } from "@/lib/depth3DEngine";
import { getDepthTemplateById, type SegmentLayoutOverride } from "@/lib/depthTemplates";
import { transliterateToHinglish } from "@/lib/hinglishTransliterator";
import { resetWhisperWorker } from "@/lib/whisperClient";
import { cn, formatTimecode, generateId } from "@/lib/utils";
import type { SfxType, WordItem } from "@/types/studio";

const HIGHLIGHT_SWATCHES = [
  "#22D3EE",
  "#A855F7",
  "#4ADE80",
  "#FACC15",
  "#FB923C",
  "#F43F5E",
];

const QUICK_EMOJIS = ["🔥", "⚡", "🚀", "💰", "🎯", "✨", "💡", "🎬", "👑", "💯"];

interface TranscriptPanelProps {
  onTranscribe: () => void;
  onSeek: (time: number) => void;
}

export function TranscriptPanel({ onTranscribe, onSeek }: TranscriptPanelProps) {
  const words = useEditorStore((s) => s.words);
  const currentTime = useEditorStore((s) => s.currentTime);
  const duration = useEditorStore((s) => s.duration);
  const language = useEditorStore((s) => s.language);
  const setLanguage = useEditorStore((s) => s.setLanguage);
  const selectedModel = useEditorStore((s) => s.selectedWhisperModel);
  const setSelectedModel = useEditorStore((s) => s.setSelectedWhisperModel);
  const cloudAvailable = useEditorStore((s) => s.cloudAvailable);
  const useCloudMode = useEditorStore((s) => s.useCloudMode);
  const setUseCloudMode = useEditorStore((s) => s.setUseCloudMode);
  const transcription = useEditorStore((s) => s.transcription);
  const videoBlob = useEditorStore((s) => s.videoBlob);

  const selectedWordId = useEditorStore((s) => s.selectedWordId);
  const setSelectedWordId = useEditorStore((s) => s.setSelectedWordId);
  const setWords = useEditorStore((s) => s.setWords);
  const updateWord = useEditorStore((s) => s.updateWord);
  const deleteWord = useEditorStore((s) => s.deleteWord);
  const splitWord = useEditorStore((s) => s.splitWord);
  const mergeWithNext = useEditorStore((s) => s.mergeWithNext);
  const replaceAllInTranscript = useEditorStore((s) => s.replaceAllInTranscript);
  const wordsPerLine = useEditorStore((s) => s.style.wordsPerLine);
  const depthStudio = useEditorStore((s) => s.depthStudio);
  const setSegmentLayout = useEditorStore((s) => s.setSegmentLayout);
  const setHeroWord = useEditorStore((s) => s.setHeroWord);
  const activeEngineLabel = useEditorStore((s) => s.activeEngineLabel);
  const transcriptionMode = useEditorStore((s) => s.transcriptionMode);
  const setTranscriptionMode = useEditorStore((s) => s.setTranscriptionMode);
  const hintKeywords = useEditorStore((s) => s.hintKeywords);
  const setHintKeywords = useEditorStore((s) => s.setHintKeywords);
  const exactScript = useEditorStore((s) => s.exactScript);
  const setExactScript = useEditorStore((s) => s.setExactScript);

  const srtInputRef = useRef<HTMLInputElement>(null);

  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [showFind, setShowFind] = useState(false);
  const [findTerm, setFindTerm] = useState("");
  const [replaceTerm, setReplaceTerm] = useState("");
  const [replaceMsg, setReplaceMsg] = useState<string | null>(null);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteDraft, setPasteDraft] = useState("");
  const [openToolFor, setOpenToolFor] = useState<"color" | "sfx" | "emoji" | null>(null);
  const [micActive, setMicActive] = useState(false);
  const [micInterim, setMicInterim] = useState("");
  const [showBoostDrawer, setShowBoostDrawer] = useState(false);
  const [groqKeyDraft, setGroqKeyDraft] = useState("");
  const [geminiKeyDraft, setGeminiKeyDraft] = useState("");
  const [boostSavedMsg, setBoostSavedMsg] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    try {
      const savedGroq = localStorage.getItem("himcut_groq_key") || "";
      const savedGemini = localStorage.getItem("himcut_gemini_key") || "";
      if (savedGroq) setGroqKeyDraft(savedGroq);
      if (savedGemini) setGeminiKeyDraft(savedGemini);
    } catch {
      // ignore storage errors
    }
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleSaveBoostKey = () => {
    try {
      const g = groqKeyDraft.trim();
      const gm = geminiKeyDraft.trim();
      if (g) localStorage.setItem("himcut_groq_key", g);
      else localStorage.removeItem("himcut_groq_key");
      if (gm) localStorage.setItem("himcut_gemini_key", gm);
      else localStorage.removeItem("himcut_gemini_key");

      if (g || gm) {
        setUseCloudMode(true);
        useEditorStore
          .getState()
          .setActiveEngineLabel(g ? "Whisper Large-v3 HD" : "Gemini Audio");
        setBoostSavedMsg(
          `Saved locally! Active: ${g ? "Whisper Large-v3 HD" : "Gemini Audio"}`
        );
      } else {
        setUseCloudMode(false);
        useEditorStore.getState().setActiveEngineLabel("Local Offline AI");
        setBoostSavedMsg("Cleared keys — using Local Offline AI.");
      }
      setTimeout(() => setBoostSavedMsg(null), 3200);
    } catch {
      setBoostSavedMsg("Could not access browser storage.");
    }
  };

  const toggleLiveMic = () => {
    if (micActive) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setMicActive(false);
      setMicInterim("");
      return;
    }

    const SpeechCtor =
      (window as unknown as {
        SpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: (ev: {
            resultIndex: number;
            results: ArrayLike<{
              isFinal: boolean;
              0: { transcript: string };
            }>;
          }) => void;
          onerror: (ev: { error?: string }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: (ev: {
            resultIndex: number;
            results: ArrayLike<{
              isFinal: boolean;
              0: { transcript: string };
            }>;
          }) => void;
          onerror: (ev: { error?: string }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: (ev: {
            resultIndex: number;
            results: ArrayLike<{
              isFinal: boolean;
              0: { transcript: string };
            }>;
          }) => void;
          onerror: (ev: { error?: string }) => void;
          onend: () => void;
          start: () => void;
          stop: () => void;
        };
      }).webkitSpeechRecognition;

    if (!SpeechCtor) {
      useEditorStore.getState().setTranscription({
        state: "error",
        progress: 0,
        message: "Live Mic requires Chrome or Edge browser (Web Speech API).",
      });
      return;
    }

    const rec = new SpeechCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang =
      language === "hinglish" || language === "hi"
        ? "hi-IN"
        : language === "ta"
          ? "ta-IN"
          : language === "bn"
            ? "bn-IN"
            : language === "mr"
              ? "mr-IN"
              : language === "te"
                ? "te-IN"
                : language === "gu"
                  ? "gu-IN"
                  : language === "kn"
                    ? "kn-IN"
                    : language === "ml"
                      ? "ml-IN"
                      : language === "pa"
                        ? "pa-IN"
                        : language === "ur"
                          ? "ur-IN"
                          : "en-IN";

    rec.onresult = (ev) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const raw = res[0]?.transcript?.trim() || "";
        if (!raw) continue;
        if (res.isFinal) {
          const textOut = language === "hinglish" ? transliterateToHinglish(raw) : raw;
          const tokens = textOut.split(/\s+/).filter(Boolean);
          const st = useEditorStore.getState();
          const lastEnd = st.words.length
            ? st.words[st.words.length - 1].end + 0.08
            : st.currentTime;
          const baseStart = st.isPlaying ? Math.max(st.currentTime - tokens.length * 0.28, lastEnd - 0.5, 0) : lastEnd;
          let cursor = baseStart;
          const added: WordItem[] = tokens.map((tok) => {
            const dur = Math.max(0.22, Math.min(0.65, tok.length * 0.068));
            const item: WordItem = {
              id: generateId("w"),
              text: tok,
              start: Number(cursor.toFixed(3)),
              end: Number((cursor + dur).toFixed(3)),
            };
            cursor += dur + 0.04;
            return item;
          });
          st.setWords([...st.words, ...added]);
          st.setTranscription({
            state: "done",
            progress: 100,
            message: `Live caption added (${st.words.length + added.length} words)`,
          });
        } else {
          interim += (interim ? " " : "") + (language === "hinglish" ? transliterateToHinglish(raw) : raw);
        }
      }
      setMicInterim(interim);
    };

    rec.onerror = (ev) => {
      setMicActive(false);
      setMicInterim("");
      useEditorStore.getState().setTranscription({
        state: "error",
        progress: 0,
        message: `Live Mic error: ${ev.error || "Permission denied"}.`,
      });
    };

    rec.onend = () => {
      setMicActive(false);
      setMicInterim("");
    };

    try {
      rec.start();
      recognitionRef.current = rec;
      setMicActive(true);
      useEditorStore.getState().setTranscription({
        state: "transcribing",
        progress: 100,
        message: "Listening live mic… speak clearly!",
      });
    } catch {
      setMicActive(false);
    }
  };

  const handleCancelWhisper = () => {
    resetWhisperWorker();
    useEditorStore.getState().setTranscription({
      state: "idle",
      progress: 0,
      message: "",
    });
  };

  const handleTryTinyModel = () => {
    setSelectedModel("onnx-community/whisper-tiny");
    setTimeout(() => onTranscribe(), 60);
  };

  const segments = useMemo(() => {
    if (depthStudio.active) {
      return buildDepthSegments(words, depthStudio, wordsPerLine).map((d) => ({
        words: d.words,
        layout: d.layout,
        override: depthStudio.segmentLayouts?.[d.index] ?? ("auto" as SegmentLayoutOverride),
      }));
    }
    const size = Math.max(2, Math.min(8, Math.round(wordsPerLine * 2)));
    const out: Array<{ words: WordItem[]; layout?: string; override?: SegmentLayoutOverride }> = [];
    for (let i = 0; i < words.length; i += size) {
      out.push({ words: words.slice(i, i + size) });
    }
    return out;
  }, [words, wordsPerLine, depthStudio]);

  const depthTmpl = getDepthTemplateById(depthStudio.templateId);

  const selectedWord = words.find((w) => w.id === selectedWordId) ?? null;

  const handleImportSubtitle = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const parsed = parseSubtitlesToWords(text);
    if (parsed.length > 0) {
      const processed =
        language === "hinglish"
          ? parsed.map((w) => ({ ...w, text: transliterateToHinglish(w.text) }))
          : parsed;
      setWords(processed);
    }
  };

  const handleApplyPaste = () => {
    if (!pasteDraft.trim()) return;
    const raw = language === "hinglish" ? transliterateToHinglish(pasteDraft) : pasteDraft;
    const vocalRegions = useEditorStore.getState().vocalRegions;
    const timed = alignLyricsToVocalRegions(raw, vocalRegions, duration || 12);
    setWords(timed);
    useEditorStore.getState().setTranscription({
      state: "done",
      progress: 100,
      message: `Synced ${timed.length} lyrics words to vocal peaks!`,
    });
    setPasteDraft("");
    setShowPasteModal(false);
  };

  const handleReplace = () => {
    const n = replaceAllInTranscript(findTerm, replaceTerm);
    setReplaceMsg(`Replaced ${n} match${n === 1 ? "" : "es"}`);
    setTimeout(() => setReplaceMsg(null), 2500);
  };

  const isBusy =
    transcription.state === "loading-model" || transcription.state === "transcribing";

  return (
    <aside className="glass-panel flex h-full flex-col overflow-hidden border-y-0 border-l-0 border-r border-white/10">
      {/* Header Controls */}
      <div className="border-b border-white/10 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-200">
            AI Transcript
          </h2>
          <span
            title="Active Transcription Engine"
            className={cn(
              "rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider",
              activeEngineLabel.includes("Whisper Large")
                ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                : activeEngineLabel.includes("Gemini")
                  ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                  : "border-emerald-400/35 bg-emerald-500/10 text-emerald-300"
            )}
          >
            {activeEngineLabel}
          </span>
        </div>

        {/* Language & Script Selector */}
        <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
          <Globe className="h-3 w-3 text-cyan-400" />
          Language / Script
        </label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as SupportedLanguageCode)}
          className="w-full rounded-xl border border-white/10 bg-[#0a0c15] px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400/60"
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code} className="bg-[#0a0c15]">
              {l.label}
            </option>
          ))}
        </select>

        {/* Whisper Model Toggle (Free Local Browser Mode) */}
        <div className="mt-2 flex items-center gap-1.5">
          <Cpu className="h-3 w-3 shrink-0 text-violet-400" />
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value as WhisperModelId)}
            disabled={useCloudMode}
            className="w-full rounded-lg border border-white/10 bg-[#0a0c15] px-2 py-1 text-[11px] text-slate-200 outline-none disabled:opacity-50"
          >
            {WHISPER_MODELS.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#0a0c15]">
                {m.label} ({m.sizeHint})
              </option>
            ))}
          </select>
        </div>

        {/* Audio Mode (Auto / Speech / Music-Singing) + Hint Keywords + Exact Script */}
        <div className="mt-2 grid grid-cols-3 gap-1">
          {(["auto", "speech", "music"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setTranscriptionMode(m)}
              className={cn(
                "rounded-md border py-1 text-[9px] font-bold uppercase transition",
                transcriptionMode === m
                  ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                  : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
              )}
            >
              {m === "music" ? "Singing" : m}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={hintKeywords}
          onChange={(e) => setHintKeywords(e.target.value)}
          placeholder="Hint words (names, brands, chorus)…"
          className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0a0c15] px-2 py-1 text-[10px] text-white outline-none focus:border-cyan-400/50"
        />

        <textarea
          value={exactScript}
          onChange={(e) => setExactScript(e.target.value)}
          rows={2}
          placeholder="Paste Exact Lyrics / Script (0% spelling error lock)…"
          className="mt-1.5 w-full resize-none rounded-lg border border-white/10 bg-[#0a0c15] px-2 py-1 text-[10px] text-white outline-none focus:border-violet-400/50"
        />

        {/* Optional Singing / Pro Accuracy Key Drawer (100% Browser-Local, Zero Login) */}
        <button
          type="button"
          onClick={() => setShowBoostDrawer((v) => !v)}
          className={cn(
            "mt-2 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition",
            useCloudMode
              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
              : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-violet-400/40"
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-3 w-3 text-amber-300" />
            {useCloudMode ? "Pro Singing Mode: ON" : "Singing / Hindi 98% Boost (Free Key)"}
          </span>
          <span>{showBoostDrawer ? "−" : "+"}</span>
        </button>
        {showBoostDrawer && (
          <div className="mt-1.5 space-y-1.5 rounded-xl border border-amber-400/30 bg-[#0b0b14] p-2.5">
            <p className="text-[10px] leading-snug text-slate-300">
              For songs &amp; Hinglish lyrics, paste your own free{" "}
              <span className="font-semibold text-amber-200">Groq Whisper Large-v3-Turbo</span>{" "}
              key (free at <span className="underline">console.groq.com</span>). Stored strictly in your browser.
            </p>
            <input
              type="password"
              value={groqKeyDraft}
              onChange={(e) => setGroqKeyDraft(e.target.value)}
              placeholder="Groq Key (gsk_...) — Whisper Large-v3 + Llama 3.3"
              className="w-full rounded-lg border border-white/10 bg-black/50 px-2 py-1 text-[10px] text-white outline-none focus:border-amber-400/60"
            />
            <input
              type="password"
              value={geminiKeyDraft}
              onChange={(e) => setGeminiKeyDraft(e.target.value)}
              placeholder="Gemini Key (AIza...) — Best for Singing/Music"
              className="w-full rounded-lg border border-white/10 bg-black/50 px-2 py-1 text-[10px] text-white outline-none focus:border-cyan-400/60"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleSaveBoostKey}
                className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/40 hover:bg-amber-500/30"
              >
                {groqKeyDraft.trim() || geminiKeyDraft.trim() ? "Save & Enable" : "Use Local AI"}
              </button>
              {cloudAvailable && (
                <button
                  type="button"
                  onClick={() => setUseCloudMode(!useCloudMode)}
                  className="text-[10px] font-semibold text-cyan-300"
                >
                  Server: {useCloudMode ? "ON" : "OFF"}
                </button>
              )}
            </div>
            {boostSavedMsg && <p className="text-[10px] text-emerald-300">{boostSavedMsg}</p>}
          </div>
        )}

        {/* Primary Transcribe + Live Mic Controls */}
        <div className="mt-2.5 flex gap-1.5">
          <button
            type="button"
            onClick={onTranscribe}
            disabled={!videoBlob || isBusy}
            className="cosmic-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {transcription.state === "loading-model" ? "Loading AI…" : "Transcribing…"}
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                {words.length > 0 ? "Re-Transcribe" : "Generate Captions"}
              </>
            )}
          </button>

          {isBusy ? (
            <button
              type="button"
              onClick={handleCancelWhisper}
              title="Stop transcription"
              className="inline-flex items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/15 px-2.5 text-rose-200 hover:bg-rose-500/25"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleLiveMic}
              title="Live Mic Captions (Chrome/Edge Web Speech)"
              className={cn(
                "inline-flex items-center justify-center rounded-xl border px-2.5 transition",
                micActive
                  ? "animate-pulse border-rose-400 bg-rose-500/25 text-rose-200"
                  : "border-white/12 bg-white/[0.04] text-cyan-300 hover:border-cyan-400/45 hover:bg-cyan-500/15"
              )}
            >
              {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Live Mic Interim Text Preview */}
        {micActive && micInterim && (
          <div className="mt-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] italic text-cyan-100">
            “{micInterim}…”
          </div>
        )}

        {/* Live Model Download / Transcription Progress & Error Recovery */}
        {transcription.state !== "idle" && (
          <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.03] p-2">
            <div className="flex items-start justify-between gap-2 text-[10px]">
              <span
                className={cn(
                  "leading-snug font-medium",
                  transcription.state === "error"
                    ? "text-rose-300"
                    : transcription.state === "done"
                      ? "text-emerald-300"
                      : "text-cyan-200"
                )}
              >
                {transcription.message}
              </span>
              {transcription.progress > 0 && transcription.state !== "error" && (
                <span className="shrink-0 font-mono text-slate-300">{transcription.progress}%</span>
              )}
            </div>
            {(isBusy || transcription.state === "done") && (
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-200"
                  style={{ width: `${Math.max(4, transcription.progress)}%` }}
                />
              </div>
            )}
            {transcription.state === "error" && videoBlob && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={onTranscribe}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
                <button
                  type="button"
                  onClick={handleTryTinyModel}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2 py-1 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  Use Whisper Tiny (~40MB)
                </button>
              </div>
            )}
          </div>
        )}

        {/* Secondary fallback controls: Import SRT/VTT, Paste Manual, Find & Replace */}
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <input
            ref={srtInputRef}
            type="file"
            accept=".srt,.vtt,.txt"
            className="hidden"
            onChange={(e) => handleImportSubtitle(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => srtInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-[10px] font-medium text-slate-300 hover:border-cyan-400/40 hover:text-white"
          >
            <Upload className="h-3 w-3 text-cyan-400" />
            SRT/VTT
          </button>
          <button
            type="button"
            onClick={() => setShowPasteModal((v) => !v)}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-[10px] font-medium text-slate-300 hover:border-cyan-400/40 hover:text-white"
          >
            <ClipboardPaste className="h-3 w-3 text-violet-400" />
            Paste
          </button>
          <button
            type="button"
            onClick={() => setShowFind((v) => !v)}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition",
              showFind
                ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
            )}
          >
            <Search className="h-3 w-3" />
            Find
          </button>
        </div>

        {/* Paste Transcript Drawer */}
        {showPasteModal && (
          <div className="mt-2 rounded-xl border border-violet-400/30 bg-[#0b0c16] p-2.5">
            <textarea
              value={pasteDraft}
              onChange={(e) => setPasteDraft(e.target.value)}
              rows={3}
              placeholder="Paste Hindi, Hinglish, or English script here…"
              className="w-full resize-none rounded-lg border border-white/10 bg-black/40 p-2 text-xs text-white outline-none focus:border-cyan-400/50"
            />
            <div className="mt-2 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="rounded-lg px-2.5 py-1 text-[10px] text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyPaste}
                className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[10px] font-bold text-cyan-200 ring-1 ring-cyan-400/40 hover:bg-cyan-500/30"
              >
                Sync Words
              </button>
            </div>
          </div>
        )}

        {/* Find & Replace Drawer */}
        {showFind && (
          <div className="mt-2 space-y-1.5 rounded-xl border border-white/10 bg-[#0b0c16] p-2.5">
            <input
              type="text"
              value={findTerm}
              onChange={(e) => setFindTerm(e.target.value)}
              placeholder="Find word…"
              className="w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-xs text-white outline-none focus:border-cyan-400/50"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={replaceTerm}
                onChange={(e) => setReplaceTerm(e.target.value)}
                placeholder="Replace with…"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-xs text-white outline-none focus:border-cyan-400/50"
              />
              <button
                type="button"
                onClick={handleReplace}
                className="shrink-0 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[10px] font-bold text-cyan-200 ring-1 ring-cyan-400/40"
              >
                All
              </button>
            </div>
            {replaceMsg && <p className="text-[10px] text-emerald-400">{replaceMsg}</p>}
          </div>
        )}
      </div>

      {/* Selected Word Quick Toolbar */}
      {selectedWord && (
        <div className="border-b border-cyan-400/25 bg-cyan-500/[0.06] px-3 py-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="truncate text-[10px] font-bold text-cyan-200">
              “{selectedWord.text}” · {formatTimecode(selectedWord.start, true)}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setHeroWord(selectedWord.id)}
                title="Set as Behind-Head Hero Word"
                className={cn(
                  "rounded p-1 transition",
                  selectedWord.isHero
                    ? "bg-amber-500/25 text-amber-300"
                    : "text-slate-300 hover:bg-white/10 hover:text-amber-300"
                )}
              >
                <Crown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => splitWord(selectedWord.id)}
                title="Split word"
                className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <Scissors className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => mergeWithNext(selectedWord.id)}
                title="Merge with next word"
                className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <Merge className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => deleteWord(selectedWord.id)}
                title="Delete word"
                className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setOpenToolFor(openToolFor === "color" ? null : "color")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-semibold",
                openToolFor === "color"
                  ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                  : "border-white/10 bg-white/[0.04] text-slate-300"
              )}
            >
              <Highlighter className="h-3 w-3" />
              Color
            </button>
            <button
              type="button"
              onClick={() => setOpenToolFor(openToolFor === "sfx" ? null : "sfx")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-semibold",
                openToolFor === "sfx"
                  ? "border-violet-400/50 bg-violet-500/20 text-violet-200"
                  : "border-white/10 bg-white/[0.04] text-slate-300"
              )}
            >
              <Volume2 className="h-3 w-3" />
              SFX
            </button>
            <button
              type="button"
              onClick={() => setOpenToolFor(openToolFor === "emoji" ? null : "emoji")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-[10px] font-semibold",
                openToolFor === "emoji"
                  ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                  : "border-white/10 bg-white/[0.04] text-slate-300"
              )}
            >
              <SmilePlus className="h-3 w-3" />
              Emoji
            </button>
          </div>

          {openToolFor === "color" && (
            <div className="mt-2 flex items-center gap-1.5">
              {HIGHLIGHT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateWord(selectedWord.id, { highlightColor: hex, emphasized: true })}
                  className="h-5 w-5 rounded-full border border-white/25 transition hover:scale-110"
                  style={{ backgroundColor: hex }}
                  aria-label={`Highlight ${hex}`}
                />
              ))}
              <button
                type="button"
                onClick={() => updateWord(selectedWord.id, { highlightColor: undefined, emphasized: false })}
                className="ml-auto rounded px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-white"
              >
                Reset
              </button>
            </div>
          )}

          {openToolFor === "sfx" && (
            <div className="mt-2 flex flex-wrap gap-1">
              {SFX_OPTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    playSfxPreview(s.id, 0.75);
                    updateWord(selectedWord.id, { sfx: s.id as SfxType });
                  }}
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[10px] font-medium transition",
                    selectedWord.sfx === s.id
                      ? "border-violet-400 bg-violet-500/25 text-violet-100"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25"
                  )}
                >
                  {s.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => updateWord(selectedWord.id, { sfx: null })}
                className="rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-rose-300"
              >
                None
              </button>
            </div>
          )}

          {openToolFor === "emoji" && (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => updateWord(selectedWord.id, { emoji: em })}
                  className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-sm hover:scale-110"
                >
                  {em}
                </button>
              ))}
              <button
                type="button"
                onClick={() => updateWord(selectedWord.id, { emoji: null })}
                className="ml-auto text-[10px] text-slate-400 hover:text-white"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {/* Scrollable Word-Level Segments */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {segments.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center">
            <Sparkles className="mb-2 h-7 w-7 text-cyan-400/60" />
            <p className="text-xs font-semibold text-slate-300">No captions yet</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Load a video &amp; click Generate Free AI Captions, import an SRT/VTT, or paste a script.
            </p>
          </div>
        ) : (
          segments.map((seg, sIdx) => (
            <div
              key={`seg-${sIdx}`}
              className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-2.5 transition hover:border-white/15"
            >
              <div className="mb-1.5 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => onSeek(seg.words[0].start)}
                  className="font-mono text-[10px] font-semibold text-cyan-400/85 hover:text-cyan-300"
                >
                  {formatTimecode(seg.words[0].start, true)} → {formatTimecode(seg.words[seg.words.length - 1].end, true)}
                </button>
                {depthStudio.active && (
                  <select
                    value={seg.override ?? "auto"}
                    onChange={(e) =>
                      setSegmentLayout(sIdx, e.target.value as SegmentLayoutOverride)
                    }
                    title="Override 3D layout for this segment"
                    className="max-w-[116px] rounded-md border border-rose-400/35 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 outline-none"
                  >
                    {depthTmpl.supportedLayouts.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-[#0a0c15] text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {seg.words.map((word) => {
                  const isActive =
                    currentTime >= word.start - 0.04 && currentTime <= word.end + 0.08;
                  const isSelected = selectedWordId === word.id;
                  const isEditing = editingWordId === word.id;

                  if (isEditing) {
                    return (
                      <input
                        key={word.id}
                        autoFocus
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        onBlur={() => {
                          if (editDraft.trim()) {
                            updateWord(word.id, { text: editDraft.trim() });
                          }
                          setEditingWordId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            if (editDraft.trim()) {
                              updateWord(word.id, { text: editDraft.trim() });
                            }
                            setEditingWordId(null);
                          } else if (e.key === "Escape") {
                            setEditingWordId(null);
                          }
                        }}
                        className="w-24 rounded-md border border-cyan-400 bg-black/80 px-1.5 py-0.5 text-xs text-white outline-none"
                      />
                    );
                  }

                  return (
                    <button
                      key={word.id}
                      type="button"
                      onClick={() => {
                        setSelectedWordId(word.id);
                        onSeek(word.start);
                      }}
                      onDoubleClick={() => {
                        setEditingWordId(word.id);
                        setEditDraft(word.text);
                      }}
                      title="Click to seek • Double-click to edit • Click Crown above to set Behind-Head Hero"
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-medium transition",
                        isActive
                          ? "border-cyan-400/70 bg-cyan-500/20 text-white shadow-[0_0_12px_rgba(6,182,212,0.3)]"
                          : isSelected
                            ? "border-violet-400/60 bg-violet-500/20 text-violet-100"
                            : "border-white/[0.06] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white"
                      )}
                    >
                      {word.isHero && <Crown className="h-2.5 w-2.5 text-amber-300" />}
                      <span
                        style={
                          word.highlightColor ? { color: word.highlightColor } : undefined
                        }
                      >
                        {word.text}
                      </span>
                      {word.emoji && <span className="text-[11px]">{word.emoji}</span>}
                      {word.sfx && (
                        <span className="h-1.5 w-1.5 rounded-full bg-violet-400" title={`SFX: ${word.sfx}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
