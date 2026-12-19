import { create } from "zustand";
import { temporal } from "zundo";
import type {
  AudioSettings,
  CaptionStyle,
  CropSettings,
  CustomDepthPresetRecord,
  DepthMaskSettings,
  DepthStudioConfig,
  ProjectRecord,
  RelightSettings,
  SfxType,
  WordItem,
} from "@/types/studio";
import type { AspectRatioKey, SupportedLanguageCode, WhisperModelId } from "@/lib/config";
import type { DepthTemplateId, SegmentLayoutOverride } from "@/lib/depthTemplates";
import { getDepthTemplateById } from "@/lib/depthTemplates";
import { getPresetById } from "@/lib/captionPresets";
import { assignAutoSfx } from "@/lib/sfxEngine";
import { generateId } from "@/lib/utils";
import { createDefaultDepthStudioConfig, createEmptyProject } from "@/lib/localDb";

export interface TranscriptionStatus {
  state: "idle" | "loading-model" | "transcribing" | "done" | "error";
  progress: number;
  message: string;
  device?: "webgpu" | "wasm" | "cloud";
}

interface EditableSnapshot {
  title: string;
  aspectRatio: AspectRatioKey;
  language: SupportedLanguageCode;
  presetId: string;
  words: WordItem[];
  style: CaptionStyle;
  depthMask: DepthMaskSettings;
  depthStudio: DepthStudioConfig;
  audio: AudioSettings;
  relight: RelightSettings;
  crop: CropSettings;
}

export interface EditorState extends EditableSnapshot {
  projectId: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  videoUrl: string | null;
  videoBlob: Blob | null;
  videoFileName: string;
  videoMimeType: string;
  videoSize: number;
  waveformPeaks: number[];
  vocalRegions: Array<{ start: number; end: number }>;
  thumbnailDataUrl: string | null;
  isDemo: boolean;

  // Transport & UI state (not undo-tracked)
  currentTime: number;
  isPlaying: boolean;
  timelineZoom: number;
  showSafeZone: boolean;
  selectedWordId: string | null;
  activeInspectorTab: "depth3d" | "templates" | "style" | "depth" | "audio" | "relight";
  exportModalOpen: boolean;
  cloudAvailable: boolean;
  useCloudMode: boolean;
  activeEngineLabel: string;
  transcriptionMode: "auto" | "speech" | "music";
  hintKeywords: string;
  exactScript: string;
  selectedWhisperModel: WhisperModelId;
  transcription: TranscriptionStatus;
  dirtyAt: number;

  // Actions
  hydrateProject: (project: ProjectRecord, videoBlob?: Blob | null) => void;
  setTitle: (title: string) => void;
  setVideoMedia: (payload: {
    blob: Blob;
    url: string;
    name: string;
    type: string;
    size: number;
    duration?: number;
    thumbnailDataUrl?: string;
    isDemo?: boolean;
  }) => void;
  setDuration: (duration: number) => void;
  setTrimRange: (trimStart: number, trimEnd: number) => void;
  setWaveformPeaks: (peaks: number[]) => void;
  setVocalRegions: (regions: Array<{ start: number; end: number }>) => void;
  setThumbnail: (dataUrl: string) => void;
  setCurrentTime: (t: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setTimelineZoom: (zoom: number) => void;
  setShowSafeZone: (show: boolean) => void;
  setSelectedWordId: (id: string | null) => void;
  setActiveInspectorTab: (tab: EditorState["activeInspectorTab"]) => void;
  setExportModalOpen: (open: boolean) => void;
  setCloudAvailable: (available: boolean) => void;
  setUseCloudMode: (use: boolean) => void;
  setActiveEngineLabel: (label: string) => void;
  setTranscriptionMode: (mode: "auto" | "speech" | "music") => void;
  setHintKeywords: (keywords: string) => void;
  setExactScript: (script: string) => void;
  setSelectedWhisperModel: (model: WhisperModelId) => void;
  setTranscription: (status: TranscriptionStatus) => void;

  // Undoable edits
  setAspectRatio: (ratio: AspectRatioKey) => void;
  setLanguage: (lang: SupportedLanguageCode) => void;
  applyPreset: (presetId: string) => void;
  selectDepthTemplate: (templateId: DepthTemplateId) => void;
  updateDepthStudio: (patch: Partial<DepthStudioConfig>) => void;
  setSegmentLayout: (segmentIndex: number, layout: SegmentLayoutOverride) => void;
  shuffleDepthRhythm: () => void;
  setHeroWord: (wordId: string) => void;
  applyCustomDepthPreset: (preset: CustomDepthPresetRecord) => void;
  disableDepthStudio: () => void;
  updateStyle: (patch: Partial<CaptionStyle>) => void;
  updateDepthMask: (patch: Partial<DepthMaskSettings>) => void;
  updateAudio: (patch: Partial<AudioSettings>) => void;
  updateRelight: (patch: Partial<RelightSettings>) => void;
  updateCrop: (patch: Partial<CropSettings>) => void;

  // Word-level editing
  setWords: (words: WordItem[]) => void;
  updateWord: (id: string, patch: Partial<WordItem>) => void;
  deleteWord: (id: string) => void;
  splitWord: (id: string) => void;
  mergeWithNext: (id: string) => void;
  replaceAllInTranscript: (find: string, replaceWith: string) => number;
  applyAutoSfx: () => void;
  clearAllSfx: () => void;
  setWordSfx: (id: string, sfx: SfxType | null) => void;

  // Export record builder
  toProjectRecord: () => ProjectRecord;
}

const initialProject = createEmptyProject();

export const useEditorStore = create<EditorState>()(
  temporal(
    (set, get) => ({
      projectId: initialProject.id,
      title: initialProject.title,
      duration: 0,
      trimStart: 0,
      trimEnd: 0,
      aspectRatio: initialProject.aspectRatio,
      language: initialProject.language,
      presetId: initialProject.presetId,
      words: initialProject.words,
      style: initialProject.style,
      depthMask: initialProject.depthMask,
      depthStudio: initialProject.depthStudio ?? createDefaultDepthStudioConfig("crimson-depth-editorial", false),
      audio: initialProject.audio,
      relight: initialProject.relight,
      crop: initialProject.crop,

      videoUrl: null,
      videoBlob: null,
      videoFileName: "",
      videoMimeType: "video/mp4",
      videoSize: 0,
      waveformPeaks: [],
      vocalRegions: [],
      thumbnailDataUrl: null,
      isDemo: false,

      currentTime: 0,
      isPlaying: false,
      timelineZoom: 1,
      showSafeZone: false,
      selectedWordId: null,
      activeInspectorTab: "depth3d",
      exportModalOpen: false,
      cloudAvailable: false,
      useCloudMode: false,
      activeEngineLabel: "Local Offline AI",
      transcriptionMode: "auto",
      hintKeywords: "",
      exactScript: "",
      selectedWhisperModel: "onnx-community/whisper-small",
      transcription: { state: "idle", progress: 0, message: "" },
      dirtyAt: 0,

      hydrateProject: (project, videoBlob) => {
        const prevUrl = get().videoUrl;
        if (prevUrl && prevUrl.startsWith("blob:")) {
          URL.revokeObjectURL(prevUrl);
        }
        const nextUrl = videoBlob ? URL.createObjectURL(videoBlob) : null;
        set({
          projectId: project.id,
          title: project.title,
          duration: project.duration || 0,
          trimStart: project.trimStart ?? 0,
          trimEnd: project.trimEnd ?? (project.duration || 0),
          aspectRatio: project.aspectRatio,
          language: project.language,
          presetId: project.presetId,
          words: project.words || [],
          style: { ...project.style },
          depthMask: { ...project.depthMask },
          depthStudio: project.depthStudio
            ? { ...project.depthStudio }
            : createDefaultDepthStudioConfig("crimson-depth-editorial", false),
          audio: { ...project.audio },
          relight: { ...project.relight },
          crop: { ...project.crop },
          videoBlob: videoBlob ?? null,
          videoUrl: nextUrl,
          videoFileName: project.videoFileName ?? "",
          videoMimeType: project.videoMimeType ?? "video/mp4",
          videoSize: project.videoSize ?? (videoBlob?.size || 0),
          thumbnailDataUrl: project.thumbnailDataUrl ?? null,
          isDemo: Boolean(project.isDemo),
          currentTime: 0,
          isPlaying: false,
          selectedWordId: null,
          waveformPeaks: [],
          dirtyAt: Date.now(),
        });
      },

      setTitle: (title) => set({ title, dirtyAt: Date.now() }),

      setVideoMedia: ({ blob, url, name, type, size, duration, thumbnailDataUrl, isDemo }) => {
        const prevUrl = get().videoUrl;
        if (prevUrl && prevUrl !== url && prevUrl.startsWith("blob:")) {
          URL.revokeObjectURL(prevUrl);
        }
        set((s) => ({
          videoBlob: blob,
          videoUrl: url,
          videoFileName: name,
          videoMimeType: type || "video/mp4",
          videoSize: size,
          duration: duration ?? s.duration,
          trimStart: 0,
          trimEnd: duration ?? s.duration,
          thumbnailDataUrl: thumbnailDataUrl ?? s.thumbnailDataUrl,
          isDemo: Boolean(isDemo),
          currentTime: 0,
          isPlaying: false,
          dirtyAt: Date.now(),
        }));
      },

      setDuration: (duration) =>
        set((s) => ({
          duration,
          trimEnd: s.trimEnd > 0 && s.trimEnd <= duration ? s.trimEnd : duration,
        })),

      setTrimRange: (trimStart, trimEnd) => set({ trimStart, trimEnd, dirtyAt: Date.now() }),
      setWaveformPeaks: (waveformPeaks) => set({ waveformPeaks }),
      setVocalRegions: (vocalRegions) => set({ vocalRegions }),
      setThumbnail: (thumbnailDataUrl) => set({ thumbnailDataUrl, dirtyAt: Date.now() }),
      setCurrentTime: (currentTime) => set({ currentTime }),
      setIsPlaying: (isPlaying) => set({ isPlaying }),
      setTimelineZoom: (timelineZoom) => set({ timelineZoom }),
      setShowSafeZone: (showSafeZone) => set({ showSafeZone }),
      setSelectedWordId: (selectedWordId) => set({ selectedWordId }),
      setActiveInspectorTab: (activeInspectorTab) => set({ activeInspectorTab }),
      setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
      setCloudAvailable: (cloudAvailable) => set({ cloudAvailable }),
      setUseCloudMode: (useCloudMode) => set({ useCloudMode }),
      setActiveEngineLabel: (activeEngineLabel) => set({ activeEngineLabel }),
      setTranscriptionMode: (transcriptionMode) => set({ transcriptionMode }),
      setHintKeywords: (hintKeywords) => set({ hintKeywords }),
      setExactScript: (exactScript) => set({ exactScript }),
      setSelectedWhisperModel: (selectedWhisperModel) => set({ selectedWhisperModel }),
      setTranscription: (transcription) => set({ transcription }),

      setAspectRatio: (aspectRatio) => set({ aspectRatio, dirtyAt: Date.now() }),
      setLanguage: (language) => set({ language, dirtyAt: Date.now() }),

      applyPreset: (presetId) => {
        const preset = getPresetById(presetId);
        set((s) => ({
          presetId: preset.id,
          style: { ...preset.style },
          depthStudio: { ...s.depthStudio, active: false },
          depthMask: preset.defaultDepthBehind
            ? { ...s.depthMask, layerOrder: "behind" }
            : s.depthMask,
          dirtyAt: Date.now(),
        }));
      },

      selectDepthTemplate: (templateId) => {
        const tmpl = getDepthTemplateById(templateId);
        set((s) => ({
          depthStudio: {
            ...s.depthStudio,
            active: true,
            templateId: tmpl.id,
            extrudeDepth: tmpl.defaultExtrudeDepth,
            orbitRadius: tmpl.defaultOrbitRadius,
            primaryColor: tmpl.primaryColor,
            contrastColor: tmpl.contrastColor,
            segmentLayouts: {},
          },
          // Auto-enable MediaPipe 3D Depth Masking (edgeFeather: 3px, threshold: 0.52)
          depthMask: {
            ...s.depthMask,
            enabled: true,
            layerOrder: "behind",
            feather: tmpl.defaultFeather,
            threshold: tmpl.defaultThreshold,
            autoPosition: true,
          },
          dirtyAt: Date.now(),
        }));
      },

      updateDepthStudio: (patch) =>
        set((s) => ({
          depthStudio: { ...s.depthStudio, ...patch },
          dirtyAt: Date.now(),
        })),

      setSegmentLayout: (segmentIndex, layout) =>
        set((s) => ({
          depthStudio: {
            ...s.depthStudio,
            active: true,
            segmentLayouts: { ...s.depthStudio.segmentLayouts, [segmentIndex]: layout },
          },
          dirtyAt: Date.now(),
        })),

      shuffleDepthRhythm: () =>
        set((s) => ({
          depthStudio: {
            ...s.depthStudio,
            rhythmSeed: (s.depthStudio.rhythmSeed ?? 0) + 1,
            segmentLayouts: {},
          },
          dirtyAt: Date.now(),
        })),

      setHeroWord: (wordId) =>
        set((s) => {
          // Clear previous hero flag in the same 3-word region or simply toggle
          const target = s.words.find((w) => w.id === wordId);
          if (!target) return s;
          return {
            words: s.words.map((w) => {
              if (w.id === wordId) return { ...w, isHero: true, emphasized: true };
              if (Math.abs(w.start - target.start) < 2.2) return { ...w, isHero: false };
              return w;
            }),
            dirtyAt: Date.now(),
          };
        }),

      applyCustomDepthPreset: (preset) =>
        set(() => ({
          depthStudio: { ...preset.config, active: true },
          depthMask: { ...preset.mask, enabled: true, layerOrder: "behind" },
          dirtyAt: Date.now(),
        })),

      disableDepthStudio: () =>
        set((s) => ({
          depthStudio: { ...s.depthStudio, active: false },
          dirtyAt: Date.now(),
        })),

      updateStyle: (patch) =>
        set((s) => ({ style: { ...s.style, ...patch }, dirtyAt: Date.now() })),

      updateDepthMask: (patch) =>
        set((s) => ({ depthMask: { ...s.depthMask, ...patch }, dirtyAt: Date.now() })),

      updateAudio: (patch) =>
        set((s) => ({ audio: { ...s.audio, ...patch }, dirtyAt: Date.now() })),

      updateRelight: (patch) =>
        set((s) => ({ relight: { ...s.relight, ...patch }, dirtyAt: Date.now() })),

      updateCrop: (patch) =>
        set((s) => ({ crop: { ...s.crop, ...patch }, dirtyAt: Date.now() })),

      setWords: (words) => set({ words, dirtyAt: Date.now() }),

      updateWord: (id, patch) =>
        set((s) => ({
          words: s.words.map((w) => (w.id === id ? { ...w, ...patch } : w)),
          dirtyAt: Date.now(),
        })),

      deleteWord: (id) =>
        set((s) => ({
          words: s.words.filter((w) => w.id !== id),
          selectedWordId: s.selectedWordId === id ? null : s.selectedWordId,
          dirtyAt: Date.now(),
        })),

      splitWord: (id) =>
        set((s) => {
          const idx = s.words.findIndex((w) => w.id === id);
          if (idx === -1) return s;
          const target = s.words[idx];
          const midTime = Number(((target.start + target.end) / 2).toFixed(3));
          const parts = target.text.trim().split(/\s+/);
          const firstText = parts.length > 1 ? parts[0] : target.text.slice(0, Math.ceil(target.text.length / 2)) || target.text;
          const secondText = parts.length > 1 ? parts.slice(1).join(" ") : target.text.slice(Math.ceil(target.text.length / 2)) || "…";
          const nextWords = [...s.words];
          nextWords.splice(
            idx,
            1,
            { ...target, text: firstText, end: Math.max(target.start + 0.08, midTime - 0.01) },
            {
              id: generateId("w"),
              text: secondText,
              start: midTime,
              end: Math.max(midTime + 0.1, target.end),
            }
          );
          return { words: nextWords, dirtyAt: Date.now() };
        }),

      mergeWithNext: (id) =>
        set((s) => {
          const idx = s.words.findIndex((w) => w.id === id);
          if (idx === -1 || idx >= s.words.length - 1) return s;
          const a = s.words[idx];
          const b = s.words[idx + 1];
          const merged: WordItem = {
            ...a,
            text: `${a.text} ${b.text}`.trim(),
            end: Math.max(a.end, b.end),
            emphasized: a.emphasized || b.emphasized,
            sfx: a.sfx ?? b.sfx ?? null,
          };
          const nextWords = [...s.words];
          nextWords.splice(idx, 2, merged);
          return { words: nextWords, dirtyAt: Date.now() };
        }),

      replaceAllInTranscript: (find, replaceWith) => {
        if (!find.trim()) return 0;
        let count = 0;
        const regex = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
        set((s) => ({
          words: s.words.map((w) => {
            if (regex.test(w.text)) {
              regex.lastIndex = 0;
              count++;
              return { ...w, text: w.text.replace(regex, replaceWith) };
            }
            return w;
          }),
          dirtyAt: Date.now(),
        }));
        return count;
      },

      applyAutoSfx: () =>
        set((s) => ({
          words: assignAutoSfx(s.words, s.style.wordsPerLine),
          audio: { ...s.audio, autoSfxApplied: true },
          dirtyAt: Date.now(),
        })),

      clearAllSfx: () =>
        set((s) => ({
          words: s.words.map((w) => ({ ...w, sfx: null })),
          audio: { ...s.audio, autoSfxApplied: false },
          dirtyAt: Date.now(),
        })),

      setWordSfx: (id, sfx) =>
        set((s) => ({
          words: s.words.map((w) => (w.id === id ? { ...w, sfx } : w)),
          dirtyAt: Date.now(),
        })),

      toProjectRecord: () => {
        const s = get();
        return {
          id: s.projectId,
          title: s.title,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          duration: s.duration,
          aspectRatio: s.aspectRatio,
          language: s.language,
          presetId: s.presetId,
          words: s.words,
          style: s.style,
          depthMask: s.depthMask,
          depthStudio: s.depthStudio,
          audio: s.audio,
          relight: s.relight,
          crop: s.crop,
          trimStart: s.trimStart,
          trimEnd: s.trimEnd,
          thumbnailDataUrl: s.thumbnailDataUrl ?? undefined,
          videoFileName: s.videoFileName || undefined,
          videoMimeType: s.videoMimeType || undefined,
          videoSize: s.videoSize || undefined,
          hasVideoBlob: Boolean(s.videoBlob),
          isDemo: s.isDemo,
        };
      },
    }),
    {
      limit: 60,
      partialize: (state): EditableSnapshot => ({
        title: state.title,
        aspectRatio: state.aspectRatio,
        language: state.language,
        presetId: state.presetId,
        words: state.words,
        style: state.style,
        depthMask: state.depthMask,
        depthStudio: state.depthStudio,
        audio: state.audio,
        relight: state.relight,
        crop: state.crop,
      }),
    }
  )
);
