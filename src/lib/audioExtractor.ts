import type { WordItem } from "@/types/studio";
import { generateId } from "@/lib/utils";

const TARGET_SAMPLE_RATE = 16000;
const PEAK_NORM_MINUS_1DB = Math.pow(10, -1 / 20); // ~0.89125 (-1 dBFS)

export interface ExtractedAudioResult {
  samples16k: Float32Array;
  sampleRate: number;
  duration: number;
  peaks: number[];
  stereoBuffer: AudioBuffer;
  vocalRegions: Array<{ start: number; end: number }>;
}

/**
 * Decodes an audio/video Blob using AudioContext.decodeAudioData().
 */
async function decodeMediaBlob(blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer();
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    ctx.close().catch(() => {});
  }
}

/**
 * Transcription-only vocal clarity chain resampled STRICTLY to 16,000 Hz Mono via OfflineAudioContext:
 * 90 Hz High-Pass (cuts rumble) -> +3 dB Peaking @ 2800 Hz (vocal clarity over music/guitar) -> Peak normalize -1 dB.
 * Never alters original audio used for MP4 export!
 */
async function renderClean16kMono(decoded: AudioBuffer): Promise<Float32Array> {
  const frameCount = Math.max(1, Math.ceil(decoded.duration * TARGET_SAMPLE_RATE));
  const offline = new OfflineAudioContext(1, frameCount, TARGET_SAMPLE_RATE);

  const src = offline.createBufferSource();
  src.buffer = decoded;

  const highpass = offline.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 90;
  highpass.Q.value = 0.707;

  const vocalBoost = offline.createBiquadFilter();
  vocalBoost.type = "peaking";
  vocalBoost.frequency.value = 2800;
  vocalBoost.Q.value = 1.0;
  vocalBoost.gain.value = 3.0;

  src.connect(highpass);
  highpass.connect(vocalBoost);
  vocalBoost.connect(offline.destination);
  src.start(0);

  const rendered = await offline.startRendering();
  const raw = rendered.getChannelData(0);

  // Strict peak normalize to -1 dB
  let peak = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = Math.abs(raw[i]);
    if (a > peak) peak = a;
  }

  const out = new Float32Array(raw.length);
  if (peak > 0.0001) {
    const gain = PEAK_NORM_MINUS_1DB / peak;
    for (let i = 0; i < raw.length; i++) {
      out[i] = Math.max(-1, Math.min(1, raw[i] * gain));
    }
  }
  return out;
}

function encode16kPcmWav(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Blob {
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(bytes);
  const ws = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  ws(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  ws(8, "WAVE");
  ws(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ws(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([bytes], { type: "audio/wav" });
}

/**
 * Exports clean, exact 16kHz Mono Float32Array for local browser Whisper inference.
 */
export async function extract16kMonoFloat32(
  file: Blob
): Promise<{ samples: Float32Array; sampleRate: number; duration: number }> {
  const decoded = await decodeMediaBlob(file);
  const samples = await renderClean16kMono(decoded);
  return {
    samples,
    sampleRate: TARGET_SAMPLE_RATE,
    duration: decoded.duration,
  };
}

/**
 * Exports clean, exact 16kHz Mono PCM WAV Blob for `/api/transcribe` server APIs.
 */
export async function extractClean16kWavBlob(file: Blob): Promise<Blob> {
  const { samples, sampleRate } = await extract16kMonoFloat32(file);
  return encode16kPcmWav(samples, sampleRate);
}

/**
 * Full studio audio analysis: clean 16kHz mono samples for Whisper, untouched original
 * stereo AudioBuffer for export mastering, waveform peaks, and active vocal regions.
 */
export async function extractAudioFromBlob(
  blob: Blob,
  peakCount = 240
): Promise<ExtractedAudioResult> {
  const decoded = await decodeMediaBlob(blob);
  const samples16k = await renderClean16kMono(decoded);
  const duration = decoded.duration;

  // Detect active vocal/singing regions (100ms hops)
  const hop = 1600;
  const frameRms: number[] = [];
  let maxFrameRms = 0.001;
  for (let i = 0; i < samples16k.length; i += hop) {
    const end = Math.min(samples16k.length, i + hop);
    let sq = 0;
    for (let j = i; j < end; j++) sq += samples16k[j] * samples16k[j];
    const r = Math.sqrt(sq / Math.max(1, end - i));
    frameRms.push(r);
    if (r > maxFrameRms) maxFrameRms = r;
  }

  const activeThresh = maxFrameRms * 0.2;
  const vocalRegions: Array<{ start: number; end: number }> = [];
  let regStart = -1;
  for (let f = 0; f < frameRms.length; f++) {
    const active = frameRms[f] >= activeThresh;
    if (active && regStart === -1) {
      regStart = f * 0.1;
    } else if (!active && regStart !== -1) {
      const regEnd = f * 0.1;
      if (regEnd - regStart >= 0.3) {
        vocalRegions.push({ start: Number(regStart.toFixed(2)), end: Number(regEnd.toFixed(2)) });
      }
      regStart = -1;
    }
  }
  if (regStart !== -1) {
    vocalRegions.push({ start: Number(regStart.toFixed(2)), end: Number(duration.toFixed(2)) });
  }

  const mergedRegions: Array<{ start: number; end: number }> = [];
  for (const reg of vocalRegions) {
    const prev = mergedRegions[mergedRegions.length - 1];
    if (prev && reg.start - prev.end < 0.35) {
      prev.end = reg.end;
    } else {
      mergedRegions.push({ ...reg });
    }
  }

  // Normalized waveform peaks from untouched original audio
  const chData = decoded.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(chData.length / peakCount));
  const peaks: number[] = [];
  let maxPeak = 0.001;
  for (let i = 0; i < peakCount; i++) {
    const start = i * blockSize;
    const end = Math.min(chData.length, start + blockSize);
    let max = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(chData[j]);
      if (v > max) max = v;
    }
    peaks.push(max);
    if (max > maxPeak) maxPeak = max;
  }

  return {
    samples16k,
    sampleRate: TARGET_SAMPLE_RATE,
    duration,
    peaks: peaks.map((p) => Number((p / maxPeak).toFixed(3))),
    stereoBuffer: decoded,
    vocalRegions: mergedRegions.length ? mergedRegions : [{ start: 0, end: duration }],
  };
}

export function alignLyricsToVocalRegions(
  rawText: string,
  vocalRegions: Array<{ start: number; end: number }>,
  totalDuration: number
): WordItem[] {
  const tokens = rawText
    .replace(/\r?\n/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) return [];

  const regions = vocalRegions.length
    ? vocalRegions
    : [{ start: 0, end: Math.max(2, totalDuration) }];
  const totalVocalSpan = regions.reduce((acc, r) => acc + Math.max(0.2, r.end - r.start), 0);
  const weights = tokens.map((t) => Math.max(2, t.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const mapNormToTime = (u: number): number => {
    let target = Math.max(0, Math.min(1, u)) * totalVocalSpan;
    for (const r of regions) {
      const span = Math.max(0.2, r.end - r.start);
      if (target <= span) return r.start + target;
      target -= span;
    }
    return regions[regions.length - 1].end;
  };

  let accWeight = 0;
  return tokens.map((tok, i) => {
    const startU = accWeight / totalWeight;
    accWeight += weights[i];
    const endU = accWeight / totalWeight;
    const s = mapNormToTime(startU);
    const e = Math.max(s + 0.14, mapNormToTime(endU));
    return {
      id: generateId("w"),
      text: tok,
      start: Number(s.toFixed(3)),
      end: Number(e.toFixed(3)),
    };
  });
}

export function buildSilentAudioBuffer(duration: number, sampleRate = 48000): AudioBuffer {
  const frames = Math.max(1, Math.ceil(Math.max(1, duration) * sampleRate));
  const ctx = new OfflineAudioContext(2, frames, sampleRate);
  return ctx.createBuffer(2, frames, sampleRate);
}

export { encode16kPcmWav };
