"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useStore } from "zustand";
import { TopBar } from "@/components/editor/TopBar";
import { TranscriptPanel } from "@/components/editor/TranscriptPanel";
import { VideoCanvas } from "@/components/editor/VideoCanvas";
import { InspectorTabs } from "@/components/editor/InspectorTabs";
import { Timeline } from "@/components/editor/Timeline";
import { ExportModal } from "@/components/editor/ExportModal";
import { useEditorStore } from "@/store/useEditorStore";
import {
  createEmptyProject,
  getProject,
  getProjectVideo,
  saveProject,
  saveProjectVideo,
} from "@/lib/localDb";
import { consumePendingUpload } from "@/lib/pendingUpload";
import {
  extractAudioFromBlob,
  extractClean16kWavBlob,
} from "@/lib/audioExtractor";
import { cleanTranscriptWords } from "@/lib/transcriptCleaner";
import { alignScriptToTranscribedWords } from "@/lib/scriptAligner";
import { ensureDepthFontsLoaded } from "@/lib/depth3DEngine";
import type { DepthTemplateId } from "@/lib/depthTemplates";
import { DEMO_DURATION_SEC, DEMO_HINGLISH_WORDS, generateDemoVideoBlob } from "@/lib/demoGenerator";
import { transliterateToHinglish } from "@/lib/hinglishTransliterator";
import { preloadStudioFonts } from "@/lib/fontLoader";
import { SUPPORTED_LANGUAGES } from "@/lib/config";
import { clamp, generateId } from "@/lib/utils";
import { startWhisperTranscription } from "@/lib/whisperClient";
import type { WordItem } from "@/types/studio";

function captureThumbnailFromBlob(blob: Blob): Promise<string | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const v = document.createElement("video");
    v.src = url;
    v.muted = true;
    v.playsInline = true;
    const cleanup = () => URL.revokeObjectURL(url);
    v.onloadeddata = () => {
      v.currentTime = Math.min(1.0, (v.duration || 2) * 0.25);
    };
    v.onseeked = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 270;
        c.height = 480;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(v, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.72));
      } catch {
        resolve(undefined);
      } finally {
        cleanup();
      }
    };
    v.onerror = () => {
      cleanup();
      resolve(undefined);
    };
  });
}

export function HimCutStudio() {
  const searchParams = useSearchParams();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hydratedRef = useRef(false);

  const [savedLabel, setSavedLabel] = useState("Saved locally");
  const [demoLoading, setDemoLoading] = useState(false);
  const [depthStatus, setDepthStatus] = useState("Ready — enable to load MediaPipe selfie_segmenter");
  const [mobilePane, setMobilePane] = useState<"transcript" | "canvas" | "inspector">("canvas");

  // Subscribe to Zundo temporal history for Undo/Redo button states
  const pastCount = useStore(useEditorStore.temporal, (s) => s.pastStates.length);
  const futureCount = useStore(useEditorStore.temporal, (s) => s.futureStates.length);

  const dirtyAt = useEditorStore((s) => s.dirtyAt);

  // Preload Google Fonts + 3D Depth Studio fonts + AUTO-ENABLE Cloud HD when .env.local keys exist!
  useEffect(() => {
    preloadStudioFonts();
    ensureDepthFontsLoaded();
    fetch("/api/transcribe")
      .then((r) => r.json())
      .then((data) => {
        if (data?.available) {
          const st = useEditorStore.getState();
          st.setCloudAvailable(true);
          st.setUseCloudMode(true);
          if (data?.activeEngine) {
            st.setActiveEngineLabel(data.activeEngine);
          }
        }
      })
      .catch(() => {});
  }, []);

  const extractAndStoreAudio = useCallback(async (blob: Blob) => {
    try {
      const extracted = await extractAudioFromBlob(blob, 260);
      useEditorStore.getState().setWaveformPeaks(extracted.peaks);
      useEditorStore.getState().setVocalRegions(extracted.vocalRegions);
      if (extracted.duration > 0) {
        useEditorStore.getState().setDuration(extracted.duration);
      }
      return extracted;
    } catch {
      return null;
    }
  }, []);

  const runTranscription = useCallback(
    async (explicitBlob?: Blob) => {
      const store = useEditorStore.getState();
      const blob = explicitBlob ?? store.videoBlob;
      if (!blob) return;

      store.setTranscription({
        state: "loading-model",
        progress: 5,
        message: "Extracting 16kHz audio in browser…",
      });

      const extracted = await extractAndStoreAudio(blob);
      if (!extracted) {
        store.setTranscription({
          state: "error",
          progress: 0,
          message: "Could not decode audio track. Try importing SRT/VTT or pasting text.",
        });
        return;
      }

      const langMeta =
        SUPPORTED_LANGUAGES.find((l) => l.code === store.language) ?? SUPPORTED_LANGUAGES[0];

      // Mode 2: Automatically activates whenever server .env.local keys OR browser keys are present!
      const localGroqKey =
        typeof window !== "undefined" ? localStorage.getItem("himcut_groq_key")?.trim() || "" : "";
      const localGeminiKey =
        typeof window !== "undefined" ? localStorage.getItem("himcut_gemini_key")?.trim() || "" : "";
      const hasAnyKey = store.cloudAvailable || Boolean(localGroqKey || localGeminiKey);
      const useCloud = hasAnyKey && (store.useCloudMode || store.cloudAvailable);

      if (useCloud) {
        try {
          store.setTranscription({
            state: "transcribing",
            progress: 45,
            message: `Transcribing exact 16kHz audio via ${store.activeEngineLabel || "Cloud HD AI"}…`,
            device: "cloud",
          });
          const wavBlob = await extractClean16kWavBlob(blob);
          const fd = new FormData();
          fd.append("file", wavBlob, "audio.wav");
          fd.append("language", store.language);
          fd.append("mode", store.transcriptionMode);
          if (store.hintKeywords.trim()) {
            fd.append("keywords", store.hintKeywords.trim());
          }
          const headers: Record<string, string> = {};
          if (localGroqKey) headers["x-groq-key"] = localGroqKey;
          if (localGeminiKey) headers["x-gemini-key"] = localGeminiKey;
          const res = await fetch("/api/transcribe", { method: "POST", body: fd, headers });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Cloud boost failed.");
          // Keep 100% of real cloud-transcribed words (only remove hallucination tags & 3x loops)
          let words: WordItem[] = cleanTranscriptWords(
            (data.words || []).map(
              (w: { text: string; start: number; end: number }) => ({
                id: generateId("w"),
                text: w.text,
                start: w.start,
                end: w.end,
              })
            )
          );

          // Lock user's exact pasted lyrics/script onto real speech timestamps if supplied!
          if (store.exactScript.trim()) {
            words = alignScriptToTranscribedWords(
              store.exactScript,
              words,
              extracted.duration,
              extracted.vocalRegions
            );
          }

          if (data.engineLabel) store.setActiveEngineLabel(data.engineLabel);
          store.setWords(words);
          store.setTranscription({
            state: "done",
            progress: 100,
            message: `${data.engineLabel || "Cloud HD"}: ${words.length} words synced${
              store.exactScript.trim() ? " (Exact Script Locked!)" : ""
            }`,
            device: "cloud",
          });
          return;
        } catch (err) {
          store.setTranscription({
            state: "error",
            progress: 0,
            message: err instanceof Error ? err.message : "Cloud transcription failed.",
          });
          return;
        }
      }

      // Mode 1: Default 100% Free In-Browser Whisper Singleton Worker (Survives Strict Mode!)
      startWhisperTranscription(
        {
          audio: extracted.samples16k,
          durationSec: extracted.duration,
          model: store.selectedWhisperModel,
          language: langMeta.whisperCode,
        },
        (msg) => {
          const st = useEditorStore.getState();

          if (msg.type === "status") {
            st.setTranscription({
              state: msg.message?.includes("Transcribing") ? "transcribing" : "loading-model",
              progress: msg.message?.includes("Transcribing")
                ? Math.max(92, st.transcription.progress)
                : Math.max(8, st.transcription.progress),
              message: msg.message || "Working…",
              device: msg.device,
            });
          } else if (msg.type === "progress") {
            st.setTranscription({
              state: "loading-model",
              progress: Math.min(92, Math.max(6, msg.progress ?? 12)),
              message: msg.file
                ? `Caching model: ${msg.file} (${msg.progress ?? 0}%)`
                : `Downloading Whisper (${msg.progress ?? 0}%)…`,
              device: msg.device,
            });
          } else if (msg.type === "ready") {
            st.setTranscription({
              state: "transcribing",
              progress: 93,
              message: msg.message || "Model ready — transcribing speech…",
              device: msg.device,
            });
          } else if (msg.type === "complete") {
            const rawChunks = msg.chunks ?? [];
            let mappedWords: WordItem[] = [];

            if (rawChunks.length > 0) {
              let cursor = 0;
              mappedWords = rawChunks
                .map((ch) => {
                  const rawText = (ch.text || "").trim();
                  if (!rawText) return null;
                  const finalText = langMeta.transliterate
                    ? transliterateToHinglish(rawText)
                    : rawText;
                  const s =
                    typeof ch.timestamp?.[0] === "number" ? ch.timestamp[0] : cursor;
                  const e =
                    typeof ch.timestamp?.[1] === "number"
                      ? Math.max(s + 0.08, ch.timestamp[1])
                      : s + 0.35;
                  cursor = e;
                  return {
                    id: generateId("w"),
                    text: finalText,
                    start: Number(s.toFixed(3)),
                    end: Number(e.toFixed(3)),
                  } satisfies WordItem;
                })
                .filter((x): x is WordItem => Boolean(x));
            } else if (msg.text?.trim()) {
              const finalText = langMeta.transliterate
                ? transliterateToHinglish(msg.text.trim())
                : msg.text.trim();
              const tokens = finalText.split(/\s+/);
              const span = Math.max(1, extracted.duration || tokens.length * 0.4);
              mappedWords = tokens.map((tok, i) => ({
                id: generateId("w"),
                text: tok,
                start: Number(((i / tokens.length) * span).toFixed(3)),
                end: Number((((i + 1) / tokens.length) * span).toFixed(3)),
              }));
            }

            let finalWords = cleanTranscriptWords(mappedWords, extracted.samples16k, 16000);
            if (st.exactScript.trim()) {
              finalWords = alignScriptToTranscribedWords(
                st.exactScript,
                finalWords,
                extracted.duration,
                extracted.vocalRegions
              );
            }

            if (finalWords.length === 0) {
              st.setTranscription({
                state: "error",
                progress: 0,
                message:
                  "No clear speech detected. Try switching Language to Auto-Detect / English, paste exact lyrics, or add free Groq/Gemini key.",
              });
              return;
            }

            st.setActiveEngineLabel("Local Offline AI");
            st.setWords(finalWords);
            st.setTranscription({
              state: "done",
              progress: 100,
              message: `Local Offline AI: ${finalWords.length} words (${(msg.device ?? "wasm").toUpperCase()})${
                st.exactScript.trim() ? " • Exact Script Locked" : ""
              }`,
              device: msg.device,
            });
          } else if (msg.type === "error") {
            st.setTranscription({
              state: "error",
              progress: 0,
              message: msg.message || "In-browser Whisper failed.",
            });
          }
        }
      );
    },
    [extractAndStoreAudio]
  );

  const handleLoadDemo = useCallback(async () => {
    setDemoLoading(true);
    try {
      const { blob, thumbnailDataUrl } = await generateDemoVideoBlob(DEMO_DURATION_SEC);
      const url = URL.createObjectURL(blob);
      const st = useEditorStore.getState();
      st.setTitle("HimCut Hinglish Demo Reel");
      st.setVideoMedia({
        blob,
        url,
        name: "himcut-demo-reel.webm",
        type: blob.type || "video/webm",
        size: blob.size,
        duration: DEMO_DURATION_SEC,
        thumbnailDataUrl,
        isDemo: true,
      });
      st.setWords(DEMO_HINGLISH_WORDS);
      st.setTranscription({
        state: "done",
        progress: 100,
        message: `Loaded demo (${DEMO_HINGLISH_WORDS.length} Hinglish words + Auto-SFX)`,
      });
      await extractAndStoreAudio(blob);
      await saveProjectVideo(st.projectId, blob, "himcut-demo-reel.webm").catch(() => {});
      await saveProject(useEditorStore.getState().toProjectRecord()).catch(() => {});
    } finally {
      setDemoLoading(false);
    }
  }, [extractAndStoreAudio]);

  const handleUploadFile = useCallback(
    async (file: File) => {
      const url = URL.createObjectURL(file);
      const st = useEditorStore.getState();
      const title = file.name.replace(/\.[^.]+$/, "") || "HimCut Reel";
      st.setTitle(title);
      st.setVideoMedia({
        blob: file,
        url,
        name: file.name,
        type: file.type || "video/mp4",
        size: file.size,
      });
      captureThumbnailFromBlob(file).then((thumb) => {
        if (thumb) useEditorStore.getState().setThumbnail(thumb);
      });
      await extractAndStoreAudio(file);
      await saveProjectVideo(st.projectId, file, file.name).catch(() => {});
      await saveProject(useEditorStore.getState().toProjectRecord()).catch(() => {});
    },
    [extractAndStoreAudio]
  );

  // Hydrate studio from pending Hero upload, IndexedDB project ID, Preset, or Demo query param
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const projectParam = searchParams.get("project");
    const presetParam = searchParams.get("preset");
    const depthParam = searchParams.get("depth") as DepthTemplateId | null;
    const demoParam = searchParams.get("demo");
    const autoParam = searchParams.get("autotranscribe");

    const boot = async () => {
      const pending = consumePendingUpload();

      if (pending) {
        const existing = await getProject(pending.projectId).catch(() => undefined);
        const proj =
          existing ??
          createEmptyProject({
            id: pending.projectId,
            title: pending.title || "HimCut Reel",
            presetId: pending.presetId || presetParam || "liquid-gold-3d",
            words: pending.initialWords || [],
            trimStart: pending.trimStart,
            trimEnd: pending.trimEnd,
            hasVideoBlob: Boolean(pending.file),
          });
        useEditorStore.getState().hydrateProject(proj, pending.file ?? null);
        if (presetParam) useEditorStore.getState().applyPreset(presetParam);
        if (pending.file) {
          captureThumbnailFromBlob(pending.file).then((thumb) => {
            if (thumb) useEditorStore.getState().setThumbnail(thumb);
          });
          await extractAndStoreAudio(pending.file);
          if (pending.autoTranscribe) {
            runTranscription(pending.file);
          }
        }
        return;
      }

      if (projectParam) {
        const saved = await getProject(projectParam).catch(() => undefined);
        if (saved) {
          const vid = await getProjectVideo(projectParam).catch(() => undefined);
          useEditorStore.getState().hydrateProject(saved, vid?.blob ?? null);
          if (presetParam) useEditorStore.getState().applyPreset(presetParam);
          if (vid?.blob) {
            await extractAndStoreAudio(vid.blob);
            if (autoParam === "1" && (!saved.words || saved.words.length === 0)) {
              runTranscription(vid.blob);
            }
          }
          return;
        }
      }

      const fresh = createEmptyProject({
        presetId: presetParam || "liquid-gold-3d",
      });
      useEditorStore.getState().hydrateProject(fresh, null);

      if (depthParam) {
        useEditorStore.getState().selectDepthTemplate(depthParam);
        useEditorStore.getState().setActiveInspectorTab("depth3d");
      }

      if (demoParam === "1") {
        await handleLoadDemo();
        if (depthParam) {
          useEditorStore.getState().selectDepthTemplate(depthParam);
        }
      }
    };

    boot();
  }, [searchParams, extractAndStoreAudio, handleLoadDemo, runTranscription]);

  // Auto-save project state locally to IndexedDB (Zero login!)
  useEffect(() => {
    if (dirtyAt === 0) return;
    setSavedLabel("Saving locally…");
    const timer = setTimeout(() => {
      const record = useEditorStore.getState().toProjectRecord();
      saveProject(record)
        .then(() => setSavedLabel("Saved locally"))
        .catch(() => setSavedLabel("Local memory"));
    }, 650);
    return () => clearTimeout(timer);
  }, [dirtyAt]);

  // Note: shared Whisper worker lives in lib/whisperClient.ts so React 19 Strict Mode
  // double-mounts never kill an active model download or transcription job.

  const handleSeek = useCallback((time: number) => {
    const v = videoRef.current;
    const dur = v?.duration || useEditorStore.getState().duration || 10;
    const next = clamp(time, 0, dur);
    if (v) v.currentTime = next;
    useEditorStore.getState().setCurrentTime(next);
  }, []);

  const handleTogglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v || !useEditorStore.getState().videoUrl) return;
    if (v.paused) {
      v.play().catch(() => {});
      useEditorStore.getState().setIsPlaying(true);
    } else {
      v.pause();
      useEditorStore.getState().setIsPlaying(false);
    }
  }, []);

  // Studio keyboard shortcuts: Space, Ctrl+Z / Ctrl+Y, Left/Right frame scrub
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          useEditorStore.temporal.getState().redo();
        } else {
          useEditorStore.temporal.getState().undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        useEditorStore.temporal.getState().redo();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSeek(useEditorStore.getState().currentTime - 1 / 30);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleSeek(useEditorStore.getState().currentTime + 1 / 30);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSeek, handleTogglePlay]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#05050A]">
      <TopBar
        onUndo={() => useEditorStore.temporal.getState().undo()}
        onRedo={() => useEditorStore.temporal.getState().redo()}
        canUndo={pastCount > 0}
        canRedo={futureCount > 0}
        savedLabel={savedLabel}
      />

      {/* Mobile/Tablet Pane Switcher */}
      <div className="flex shrink-0 items-center border-b border-white/10 bg-[#080912] p-1.5 lg:hidden">
        {(
          [
            { id: "transcript", label: "Transcript" },
            { id: "canvas", label: "Preview" },
            { id: "inspector", label: "Style & FX" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              mobilePane === tab.id
                ? "bg-gradient-to-r from-cyan-500/25 to-violet-500/25 text-cyan-200"
                : "text-slate-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3 Upper Studio Panes */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[290px_1fr_300px] xl:grid-cols-[310px_1fr_320px]">
        <div className={`${mobilePane === "transcript" ? "block" : "hidden"} min-h-0 lg:block`}>
          <TranscriptPanel
            onTranscribe={() => runTranscription()}
            onSeek={handleSeek}
          />
        </div>

        <div className={`${mobilePane === "canvas" ? "block" : "hidden"} min-h-0 lg:block`}>
          <VideoCanvas
            videoRef={videoRef}
            onUploadFile={handleUploadFile}
            onLoadDemo={handleLoadDemo}
            demoLoading={demoLoading}
            onDepthStatus={setDepthStatus}
          />
        </div>

        <div className={`${mobilePane === "inspector" ? "block" : "hidden"} min-h-0 lg:block`}>
          <InspectorTabs depthStatus={depthStatus} />
        </div>
      </div>

      {/* Bottom Interactive Multi-Track Timeline */}
      <Timeline onSeek={handleSeek} onTogglePlay={handleTogglePlay} />

      <ExportModal />
    </div>
  );
}
