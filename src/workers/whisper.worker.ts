/// <reference lib="webworker" />

import { pipeline, env } from "@huggingface/transformers";
import { cleanHallucinationText, cleanTranscriptWords } from "@/lib/transcriptCleaner";

env.allowLocalModels = false;
env.useBrowserCache = true;

const onnxWasmEnv = (
  env as unknown as {
    backends?: {
      onnx?: {
        wasm?: {
          wasmPaths?: string;
          numThreads?: number;
          proxy?: boolean;
        };
      };
    };
  }
).backends?.onnx?.wasm;

if (onnxWasmEnv && typeof self !== "undefined" && self.location?.origin) {
  onnxWasmEnv.wasmPaths = `${self.location.origin}/onnx/`;
  onnxWasmEnv.numThreads = 1;
  onnxWasmEnv.proxy = false;
}

export interface WhisperWorkerRequest {
  type: "transcribe" | "preload";
  requestId?: string;
  audio?: Float32Array;
  durationSec?: number;
  model?: string;
  language?: string | null;
  task?: "transcribe" | "translate";
}

export interface WhisperWordChunk {
  text: string;
  timestamp: [number | null, number | null];
}

export interface WhisperWorkerResponse {
  type: "status" | "progress" | "ready" | "complete" | "error";
  requestId?: string;
  message?: string;
  file?: string;
  progress?: number;
  device?: "webgpu" | "wasm";
  model?: string;
  text?: string;
  chunks?: WhisperWordChunk[];
}

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string; chunks?: WhisperWordChunk[] }>;

let activeModel: string | null = null;
let activeDevice: "webgpu" | "wasm" = "wasm";
let transcriber: AsrPipeline | null = null;

async function hasWebGpuSupport(): Promise<boolean> {
  try {
    const nav = self.navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown | null> };
    };
    if (!nav.gpu) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

function expandSegmentsToWords(
  chunks: WhisperWordChunk[],
  fallbackDuration: number,
  samples16k: Float32Array
): WhisperWordChunk[] {
  const expanded: Array<{ text: string; start: number; end: number }> = [];
  let cursor = 0;

  for (const ch of chunks) {
    const text = cleanHallucinationText(ch.text || "");
    if (!text) continue;
    const tokens = text.split(/\s+/).filter(Boolean);
    if (tokens.length === 1) {
      const s = typeof ch.timestamp?.[0] === "number" ? ch.timestamp[0] : cursor;
      const e =
        typeof ch.timestamp?.[1] === "number"
          ? Math.max(s + 0.14, ch.timestamp[1])
          : s + Math.max(0.24, tokens[0].length * 0.068);
      expanded.push({ text: tokens[0], start: s, end: e });
      cursor = e;
      continue;
    }

    const start = typeof ch.timestamp?.[0] === "number" ? ch.timestamp[0] : cursor;
    const rawEnd =
      typeof ch.timestamp?.[1] === "number"
        ? ch.timestamp[1]
        : start + Math.max(tokens.length * 0.36, 1.2);
    const end = Math.min(
      Math.max(start + 0.4, rawEnd),
      fallbackDuration > start ? fallbackDuration : rawEnd
    );
    const span = Math.max(0.25, end - start);
    const weights = tokens.map((t) => Math.max(2, t.length));
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    let localCursor = start;
    tokens.forEach((tok, idx) => {
      const dur = (weights[idx] / totalWeight) * span;
      const tEnd = idx === tokens.length - 1 ? end : Math.min(end, localCursor + dur);
      expanded.push({
        text: tok,
        start: Number(localCursor.toFixed(3)),
        end: Number(Math.max(localCursor + 0.08, tEnd).toFixed(3)),
      });
      localCursor = tEnd;
    });
    cursor = end;
  }

  const cleaned = cleanTranscriptWords(expanded, samples16k, 16000);
  return cleaned.map((w) => ({ text: w.text, timestamp: [w.start, w.end] }));
}

function makeProgressAggregator(
  modelId: string,
  requestId: string | undefined,
  post: (m: WhisperWorkerResponse) => void
) {
  const fileState = new Map<string, { loaded: number; total: number }>();

  return (info: {
    status?: string;
    file?: string;
    progress?: number;
    loaded?: number;
    total?: number;
  }) => {
    const file = info.file ?? "model";
    if (info.status === "progress") {
      if (typeof info.loaded === "number" && typeof info.total === "number" && info.total > 0) {
        fileState.set(file, { loaded: info.loaded, total: info.total });
        let loadedSum = 0;
        let totalSum = 0;
        for (const v of fileState.values()) {
          loadedSum += v.loaded;
          totalSum += v.total;
        }
        const pct = Math.min(98, Math.max(1, Math.round((loadedSum / Math.max(1, totalSum)) * 100)));
        const mbLoaded = (loadedSum / (1024 * 1024)).toFixed(1);
        const mbTotal = (totalSum / (1024 * 1024)).toFixed(1);
        post({
          type: "progress",
          requestId,
          file: `${mbLoaded} / ${mbTotal} MB`,
          progress: pct,
          device: activeDevice,
          model: modelId,
        });
      } else if (typeof info.progress === "number") {
        post({
          type: "progress",
          requestId,
          file,
          progress: Math.min(98, Math.round(info.progress)),
          device: activeDevice,
          model: modelId,
        });
      }
    } else if (info.status === "download" && info.file) {
      post({
        type: "status",
        requestId,
        message: `Downloading ${info.file.split("/").pop()}…`,
        device: activeDevice,
        model: modelId,
      });
    } else if (info.status === "done" && info.file && info.total) {
      fileState.set(file, { loaded: info.total, total: info.total });
    }
  };
}

async function loadTranscriber(modelId: string, requestId?: string): Promise<AsrPipeline> {
  if (transcriber && activeModel === modelId) {
    return transcriber;
  }

  const post = (msg: WhisperWorkerResponse) => self.postMessage(msg);
  const progressCallback = makeProgressAggregator(modelId, requestId, post);
  const shortName = modelId.split("/")[1] || modelId;
  const isLargeTurbo = modelId.includes("large-v3-turbo");

  const gpuAvailable = await hasWebGpuSupport();
  const attempts: Array<{ device: "webgpu" | "wasm"; dtype?: Record<string, string> | "q8" }> =
    isLargeTurbo && gpuAvailable
      ? [
          { device: "webgpu", dtype: { encoder_model: "fp16", decoder_model_merged: "q4" } },
          { device: "wasm", dtype: "q8" },
        ]
      : [
          { device: "wasm", dtype: "q8" },
          ...(gpuAvailable ? [{ device: "webgpu" as const, dtype: "q8" as const }] : []),
        ];

  let lastErr: unknown = null;
  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    activeDevice = attempt.device;
    post({
      type: "status",
      requestId,
      device: attempt.device,
      model: modelId,
      message:
        i === 0
          ? `Loading ${shortName} (${attempt.device.toUpperCase()})…`
          : `Retrying ${shortName} on ${attempt.device.toUpperCase()}…`,
    });

    try {
      const pipe = (await pipeline("automatic-speech-recognition", modelId, {
        device: attempt.device,
        dtype: attempt.dtype as "q8",
        progress_callback: progressCallback,
      })) as unknown as AsrPipeline;

      transcriber = pipe;
      activeModel = modelId;
      post({
        type: "ready",
        requestId,
        device: activeDevice,
        model: modelId,
        message: `${shortName} ready (${activeDevice.toUpperCase()})`,
      });
      return transcriber;
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error(`Failed to load ${shortName}. Try again or use optional free Groq/Gemini key.`);
}

async function runTranscriptionSafe(
  asr: AsrPipeline,
  audio: Float32Array,
  durationSec: number,
  language: string | null | undefined,
  requestId: string | undefined,
  modelId: string
): Promise<{ text: string; chunks: WhisperWordChunk[] }> {
  const baseOpts: Record<string, unknown> = {
    chunk_length_s: 25,
    stride_length_s: 5,
    task: "transcribe",
    temperature: 0,
    repetition_penalty: 1.15,
    no_repeat_ngram_size: 3,
    condition_on_previous_text: false,
  };
  if (language && language !== "auto") {
    baseOpts.language = language;
  }

  // Attempt 1: Exact word-level timestamps
  try {
    const res = await asr(audio, { ...baseOpts, return_timestamps: "word" });
    const rawChunks = Array.isArray(res?.chunks) ? res.chunks : [];
    const text = cleanHallucinationText(res?.text || "");
    if (rawChunks.length > 0 && rawChunks.some((c) => cleanHallucinationText(c.text || "").length > 0)) {
      const normalized = expandSegmentsToWords(rawChunks, durationSec, audio);
      if (normalized.length > 0) {
        return { text: normalized.map((w) => w.text).join(" "), chunks: normalized };
      }
    }
    if (text) {
      const normalized = expandSegmentsToWords(
        [{ text, timestamp: [0, durationSec] }],
        durationSec,
        audio
      );
      return { text: normalized.map((w) => w.text).join(" "), chunks: normalized };
    }
  } catch {
    // Fall through cleanly to segment timestamps
  }

  // Attempt 2: Segment-level timestamps interpolated into words
  self.postMessage({
    type: "status",
    requestId,
    device: activeDevice,
    model: modelId,
    message: "Aligning segment timestamps into word cues…",
  } satisfies WhisperWorkerResponse);

  const segRes = await asr(audio, { ...baseOpts, return_timestamps: true });
  const segChunks = Array.isArray(segRes?.chunks) ? segRes.chunks : [];
  const segText = cleanHallucinationText(segRes?.text || "");

  if (segChunks.length > 0 && segChunks.some((c) => cleanHallucinationText(c.text || "").length > 0)) {
    const expanded = expandSegmentsToWords(segChunks, durationSec, audio);
    if (expanded.length > 0) {
      return { text: expanded.map((w) => w.text).join(" "), chunks: expanded };
    }
  }

  if (segText) {
    const expanded = expandSegmentsToWords(
      [{ text: segText, timestamp: [0, durationSec] }],
      durationSec,
      audio
    );
    return { text: expanded.map((w) => w.text).join(" "), chunks: expanded };
  }

  return { text: "", chunks: [] };
}

self.addEventListener("message", async (ev: MessageEvent<WhisperWorkerRequest>) => {
  const { type, requestId, audio, durationSec, model, language } = ev.data;
  // Strictly default to onnx-community/whisper-small (never tiny/base)
  const targetModel = model || "onnx-community/whisper-small";

  try {
    const asr = await loadTranscriber(targetModel, requestId);
    if (type === "preload") return;

    if (type === "transcribe") {
      if (!audio || audio.length === 0) {
        self.postMessage({
          type: "error",
          requestId,
          message: "No audio samples found in this video.",
        } satisfies WhisperWorkerResponse);
        return;
      }

      let sumSq = 0;
      const stride = Math.max(1, Math.floor(audio.length / 8000));
      let count = 0;
      for (let i = 0; i < audio.length; i += stride) {
        sumSq += audio[i] * audio[i];
        count++;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, count));
      if (rms < 0.00025) {
        self.postMessage({
          type: "error",
          requestId,
          message: "Audio track appears silent. Upload speech/singing or use Paste Exact Lyrics.",
        } satisfies WhisperWorkerResponse);
        return;
      }

      const safeDur = durationSec && durationSec > 0 ? durationSec : audio.length / 16000;
      self.postMessage({
        type: "status",
        requestId,
        device: activeDevice,
        model: targetModel,
        message: `Transcribing ${Math.round(safeDur)}s exact 16kHz audio (${activeDevice.toUpperCase()})…`,
      } satisfies WhisperWorkerResponse);

      const { text, chunks } = await runTranscriptionSafe(
        asr,
        audio,
        safeDur,
        language,
        requestId,
        targetModel
      );

      self.postMessage({
        type: "complete",
        requestId,
        device: activeDevice,
        model: targetModel,
        text,
        chunks,
      } satisfies WhisperWorkerResponse);
    }
  } catch (err) {
    self.postMessage({
      type: "error",
      requestId,
      message: err instanceof Error ? err.message : "Transcription failed in browser worker.",
    } satisfies WhisperWorkerResponse);
  }
});
