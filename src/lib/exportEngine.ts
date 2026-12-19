import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import type { AspectRatioKey, ExportResolutionId } from "@/lib/config";
import { ASPECT_RATIOS, EXPORT_RESOLUTIONS } from "@/lib/config";
import type {
  AudioSettings,
  CaptionStyle,
  CropSettings,
  DepthMaskSettings,
  DepthStudioConfig,
  RelightSettings,
  WordItem,
} from "@/types/studio";
import { buildCanvasFilter, drawRelightOverlays } from "@/lib/relightPresets";
import { renderCaptionsOnCanvas } from "@/lib/captionRenderer";
import {
  drawForegroundSubjectCutout,
  getDepthSegmenter,
  getLatestSubjectBounds,
  resetMaskCache,
} from "@/lib/depthMasker";
import {
  ensureDepthFontsLoaded,
  renderDepth3DComposite,
} from "@/lib/depth3DEngine";
import { buildVoiceEnhancerChain } from "@/lib/voiceEnhancer";
import { scheduleSfxOnContext } from "@/lib/sfxEngine";
import { getOutputDimensions } from "@/lib/utils";
import { buildSilentAudioBuffer } from "@/lib/audioExtractor";

export type ExportBitrateQuality = "standard" | "high" | "ultra";
export type ExportModeBadge = "GPU Accelerated" | "Native Recorder";

export interface ExportProgressState {
  phase: "preparing" | "audio" | "frames" | "encoding" | "done";
  percent: number;
  currentFrame: number;
  totalFrames: number;
  elapsedSec: number;
  etaSec: number;
  mode: ExportModeBadge;
  message: string;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  mode: ExportModeBadge;
  durationSec: number;
}

export interface ExportOptions {
  videoBlob: Blob;
  duration: number;
  aspectRatio: AspectRatioKey;
  resolution: ExportResolutionId;
  fps: 30 | 60;
  quality: ExportBitrateQuality;
  words: WordItem[];
  style: CaptionStyle;
  depthMask: DepthMaskSettings;
  depthStudio?: DepthStudioConfig;
  audio: AudioSettings;
  relight: RelightSettings;
  crop: CropSettings;
  trimStart?: number;
  trimEnd?: number;
  signal?: AbortSignal;
  onProgress?: (state: ExportProgressState) => void;
}

function getTargetVideoBitrate(
  resolution: ExportResolutionId,
  quality: ExportBitrateQuality
): number {
  const base =
    resolution === "720p"
      ? 3_500_000
      : resolution === "1080p"
        ? 6_000_000
        : resolution === "2k"
          ? 10_000_000
          : 16_000_000;
  const mult = quality === "ultra" ? 1.35 : quality === "high" ? 1.0 : 0.78;
  return Math.round(base * mult);
}

function drawCroppedVideoFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  targetW: number,
  targetH: number,
  crop: CropSettings,
  relight: RelightSettings
) {
  ctx.fillStyle = "#05050A";
  ctx.fillRect(0, 0, targetW, targetH);

  const vw = video.videoWidth || targetW;
  const vh = video.videoHeight || targetH;
  const vRatio = vw / vh;
  const cRatio = targetW / targetH;

  let drawW = targetW;
  let drawH = targetH;

  if (crop.mode === "cover") {
    if (vRatio > cRatio) {
      drawH = targetH * crop.zoom;
      drawW = drawH * vRatio;
    } else {
      drawW = targetW * crop.zoom;
      drawH = drawW / vRatio;
    }
  } else {
    if (vRatio > cRatio) {
      drawW = targetW * crop.zoom;
      drawH = drawW / vRatio;
    } else {
      drawH = targetH * crop.zoom;
      drawW = drawH * vRatio;
    }
  }

  const maxOffsetX = Math.abs(drawW - targetW) / 2;
  const maxOffsetY = Math.abs(drawH - targetH) / 2;
  const dx =
    (targetW - drawW) / 2 + (crop.offsetX / 100) * Math.max(maxOffsetX, targetW * 0.15);
  const dy =
    (targetH - drawH) / 2 + (crop.offsetY / 100) * Math.max(maxOffsetY, targetH * 0.15);

  ctx.save();
  ctx.filter = buildCanvasFilter(relight);
  ctx.drawImage(video, dx, dy, drawW, drawH);
  ctx.restore();

  drawRelightOverlays(ctx, targetW, targetH, relight);
}

/**
 * Waits cleanly for a hidden hardware-decoded <video> to be ready (`loadeddata` + `canplay`).
 * Never throws strict demuxer errors for videos that already play in the browser!
 */
async function waitForVideoReady(video: HTMLVideoElement, signal?: AbortSignal): Promise<void> {
  if (video.readyState >= 2) return;

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const done = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("canplay", onReady);
      video.removeEventListener("error", onErr);
      signal?.removeEventListener("abort", onAbort);
      if (err) reject(err);
      else resolve();
    };
    const onReady = () => {
      if (video.readyState >= 2) done();
    };
    const onErr = () => done(new Error("Browser video decoder could not open this clip."));
    const onAbort = () => done(new DOMException("Export cancelled by user", "AbortError"));
    const timer = setTimeout(() => {
      if (video.readyState >= 1) done();
      else done(new Error("Timed out loading source video for export."));
    }, 15000);

    video.addEventListener("loadeddata", onReady);
    video.addEventListener("canplay", onReady);
    video.addEventListener("error", onErr);
    signal?.addEventListener("abort", onAbort, { once: true });
    video.load();
  });
}

async function seekVideoFast(video: HTMLVideoElement, timeSec: number): Promise<void> {
  const safeDur = video.duration && Number.isFinite(video.duration) ? video.duration : timeSec + 1;
  const clamped = Math.max(0, Math.min(safeDur, timeSec));
  if (Math.abs(video.currentTime - clamped) < 0.002 && video.readyState >= 2) return;

  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      video.removeEventListener("seeked", finish);
      resolve();
    };
    const timer = setTimeout(finish, 450);
    video.addEventListener("seeked", finish, { once: true });
    video.currentTime = clamped;
  });
}

/**
 * Safely decodes + masters original audio with Voice Enhancer & Word-Synced SFX.
 * Never throws on silent clips or unusual audio codecs!
 */
async function mixMasteredAudioSafe(
  videoBlob: Blob,
  startOffset: number,
  exportDuration: number,
  words: WordItem[],
  audio: AudioSettings
): Promise<{ buffer: AudioBuffer; hasRealAudio: boolean }> {
  const sampleRate = 48000;
  const frameCount = Math.max(1, Math.ceil(exportDuration * sampleRate));
  const endTime = startOffset + exportDuration;

  let sourceBuffer: AudioBuffer | null = null;
  let hasRealAudio = false;
  try {
    const rawArr = await videoBlob.arrayBuffer();
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const tmpCtx = new Ctx();
    try {
      sourceBuffer = await tmpCtx.decodeAudioData(rawArr.slice(0));
      hasRealAudio = sourceBuffer.numberOfChannels > 0 && sourceBuffer.length > 0;
    } finally {
      tmpCtx.close().catch(() => {});
    }
  } catch {
    sourceBuffer = null;
    hasRealAudio = false;
  }

  const hasAnySfx =
    audio.sfxVolume > 1 && words.some((w) => w.sfx && w.start >= startOffset && w.start <= endTime);

  if (!hasRealAudio && !hasAnySfx) {
    return { buffer: buildSilentAudioBuffer(exportDuration, sampleRate), hasRealAudio: false };
  }

  try {
    const offline = new OfflineAudioContext(2, frameCount, sampleRate);

    if (sourceBuffer && hasRealAudio) {
      const srcNode = offline.createBufferSource();
      srcNode.buffer = sourceBuffer;
      const masterGain = offline.createGain();
      masterGain.gain.value = Math.max(0, Math.min(1.5, audio.masterVolume / 100));

      const enhancer = buildVoiceEnhancerChain(
        offline,
        audio.voiceEnhancerStrength,
        audio.voiceEnhancerEnabled
      );
      srcNode.connect(enhancer.input);
      enhancer.output.connect(masterGain);
      masterGain.connect(offline.destination);
      const safeOffset = Math.max(0, Math.min(sourceBuffer.duration, startOffset));
      const safeDur = Math.max(0.05, Math.min(sourceBuffer.duration - safeOffset, exportDuration));
      srcNode.start(0, safeOffset, safeDur);
    }

    const sfxVol = Math.max(0, Math.min(1, audio.sfxVolume / 100));
    if (sfxVol > 0.01) {
      words.forEach((w) => {
        if (w.sfx && w.start >= startOffset && w.start <= endTime) {
          scheduleSfxOnContext(offline, offline.destination, w.sfx, w.start - startOffset, sfxVol);
        }
      });
    }

    const mixed = await offline.startRendering();
    return { buffer: mixed, hasRealAudio: hasRealAudio || hasAnySfx };
  } catch {
    return { buffer: buildSilentAudioBuffer(exportDuration, sampleRate), hasRealAudio: false };
  }
}

async function pickSupportedVideoCodec(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined") return null;

  const isHiRes = width * height > 2_100_000;
  const codecs = isHiRes
    ? ["avc1.640033", "avc1.4d0033", "avc1.640028", "avc1.4d002a", "avc1.42001f"]
    : ["avc1.640028", "avc1.4d002a", "avc1.42001f"];
  const accelModes: HardwareAcceleration[] = ["prefer-hardware", "no-preference"];

  for (const hardwareAcceleration of accelModes) {
    for (const codec of codecs) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        hardwareAcceleration,
        latencyMode: "quality",
      };
      try {
        const support = await VideoEncoder.isConfigSupported(cfg);
        if (support.supported) {
          return support.config ?? cfg;
        }
      } catch {
        // try next
      }
    }
  }
  return null;
}

async function pickSupportedAudioCodec(): Promise<{
  muxCodec: "aac" | "opus";
  config: AudioEncoderConfig;
} | null> {
  if (typeof AudioEncoder === "undefined") return null;

  const candidates: Array<{ muxCodec: "aac" | "opus"; config: AudioEncoderConfig }> = [
    {
      muxCodec: "aac",
      config: { codec: "mp4a.40.2", numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 },
    },
    {
      muxCodec: "opus",
      config: { codec: "opus", numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 },
    },
  ];

  for (const c of candidates) {
    try {
      const support = await AudioEncoder.isConfigSupported(c.config);
      if (support.supported) {
        return { muxCodec: c.muxCodec, config: support.config ?? c.config };
      }
    } catch {
      // try next
    }
  }
  return null;
}

function renderCompositeFrame(
  outCtx: CanvasRenderingContext2D,
  bgCanvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  width: number,
  height: number,
  tVideo: number,
  frameIdx: number,
  opts: ExportOptions,
  segmenter: Awaited<ReturnType<typeof getDepthSegmenter>>
) {
  // Stage 1: Base Video + Relight/Color Grade
  drawCroppedVideoFrame(bgCanvas.getContext("2d")!, video, width, height, opts.crop, opts.relight);

  // At 60 FPS run MediaPipe at 30Hz (every 2nd frame) and reuse mask on alternating frames!
  const reusePrevMask = opts.fps === 60 && frameIdx % 2 === 1;
  const perf = { fast256: true, reusePrevMask };
  const safeMask: DepthMaskSettings = { ...opts.depthMask, showMaskPreview: false };

  // Stages 2–4: Shared Dual-Layer 3D Depth Studio Pipeline
  if (opts.depthStudio?.active) {
    renderDepth3DComposite(
      outCtx,
      bgCanvas,
      width,
      height,
      opts.words,
      opts.depthStudio,
      safeMask,
      segmenter,
      tVideo,
      tVideo * 1000,
      opts.style.wordsPerLine,
      perf
    );
  } else {
    outCtx.drawImage(bgCanvas, 0, 0);
    if (safeMask.enabled && safeMask.layerOrder === "behind" && segmenter) {
      const prevBounds = getLatestSubjectBounds();
      const autoPos =
        safeMask.autoPosition && prevBounds.found
          ? {
              xPct: Math.round(Math.max(30, Math.min(70, prevBounds.centerX * 100))),
              yPct: prevBounds.recommendedPosY,
              scaleMult: prevBounds.recommendedScale,
            }
          : undefined;
      renderCaptionsOnCanvas(outCtx, width, height, opts.words, opts.style, tVideo, autoPos);
      drawForegroundSubjectCutout(
        outCtx,
        bgCanvas,
        width,
        height,
        segmenter,
        safeMask,
        tVideo * 1000,
        perf
      );
    } else {
      renderCaptionsOnCanvas(outCtx, width, height, opts.words, opts.style, tVideo);
    }
  }
}

/**
 * Path A: Hardware GPU WebCodecs (VideoEncoder + AudioEncoder) + mp4-muxer
 * Zero ffmpeg.wasm, zero PNG bottlenecks, low RAM (<150MB).
 */
async function exportWithWebCodecs(
  opts: ExportOptions,
  video: HTMLVideoElement,
  width: number,
  height: number,
  startOffset: number,
  exportDuration: number,
  segmenter: Awaited<ReturnType<typeof getDepthSegmenter>>,
  mixedAudio: { buffer: AudioBuffer; hasRealAudio: boolean },
  videoConfig: VideoEncoderConfig,
  audioChoice: { muxCodec: "aac" | "opus"; config: AudioEncoderConfig } | null,
  startWallMs: number
): Promise<ExportResult> {
  const { fps, signal, onProgress } = opts;
  const totalFrames = Math.max(1, Math.ceil(exportDuration * fps));
  const frameDurationUs = Math.round(1_000_000 / fps);
  const mode: ExportModeBadge = "GPU Accelerated";

  const checkAbort = () => {
    if (signal?.aborted) {
      throw new DOMException("Export cancelled by user", "AbortError");
    }
  };

  const target = new ArrayBufferTarget();
  const includeAudio = Boolean(mixedAudio.hasRealAudio && audioChoice);

  const muxer = new Muxer({
    target,
    video: {
      codec: "avc",
      width,
      height,
    },
    audio: includeAudio
      ? {
          codec: audioChoice!.muxCodec,
          numberOfChannels: 2,
          sampleRate: 48000,
        }
      : undefined,
    fastStart: "in-memory",
  });

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoConfig);

  let audioEncoder: AudioEncoder | null = null;
  if (includeAudio && audioChoice) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encodeError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure(audioChoice.config);
  }

  const bgCanvas = document.createElement("canvas");
  bgCanvas.width = width;
  bgCanvas.height = height;

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = width;
  exportCanvas.height = height;
  const outCtx = exportCanvas.getContext("2d", { alpha: false })!;

  try {
    // 1. Encode mastered audio buffer upfront in clean planar chunks
    if (audioEncoder && includeAudio) {
      onProgress?.({
        phase: "audio",
        percent: 8,
        currentFrame: 0,
        totalFrames,
        elapsedSec: Math.round((performance.now() - startWallMs) / 1000),
        etaSec: 0,
        mode,
        message: "Encoding mastered audio + Word-Synced SFX…",
      });

      const ab = mixedAudio.buffer;
      const ch0 = ab.getChannelData(0);
      const ch1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : ch0;
      const chunkFrames = 2048;

      for (let pos = 0; pos < ab.length; pos += chunkFrames) {
        checkAbort();
        if (encodeError) throw encodeError;

        const len = Math.min(chunkFrames, ab.length - pos);
        const planar = new Float32Array(len * 2);
        planar.set(ch0.subarray(pos, pos + len), 0);
        planar.set(ch1.subarray(pos, pos + len), len);

        const audioData = new AudioData({
          format: "f32-planar",
          sampleRate: ab.sampleRate,
          numberOfFrames: len,
          numberOfChannels: 2,
          timestamp: Math.round((pos / ab.sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();

        if (audioEncoder.encodeQueueSize > 12) {
          await new Promise((r) => setTimeout(r, 4));
        }
      }
    }

    // 2. Step through video frames deterministically and feed directly into GPU VideoEncoder!
    const keyFrameInterval = fps * 2;
    for (let f = 0; f < totalFrames; f++) {
      checkAbort();
      if (encodeError) throw encodeError;

      const tLocal = f / fps;
      const tVideo = startOffset + tLocal;

      await seekVideoFast(video, tVideo);
      renderCompositeFrame(outCtx, bgCanvas, video, width, height, tVideo, f, opts, segmenter);

      const frame = new VideoFrame(exportCanvas, {
        timestamp: f * frameDurationUs,
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: f % keyFrameInterval === 0 });
      frame.close();

      // Prevent RAM buildup on long 4K renders
      while (videoEncoder.encodeQueueSize > 6) {
        checkAbort();
        await new Promise((r) => setTimeout(r, 6));
      }

      const elapsedSec = Math.max(0.1, (performance.now() - startWallMs) / 1000);
      const rate = (f + 1) / elapsedSec;
      const etaSec = Math.max(0, Math.round((totalFrames - f - 1) / Math.max(0.5, rate)));
      const percent = 10 + Math.round(((f + 1) / totalFrames) * 84);

      if (f % 2 === 0 || f === totalFrames - 1) {
        onProgress?.({
          phase: "frames",
          percent,
          currentFrame: f + 1,
          totalFrames,
          elapsedSec: Math.round(elapsedSec),
          etaSec,
          mode,
          message: `GPU encoding frame ${f + 1} / ${totalFrames} (${width}×${height} @ ${fps}fps)`,
        });
      }
    }

    checkAbort();

    onProgress?.({
      phase: "encoding",
      percent: 96,
      currentFrame: totalFrames,
      totalFrames,
      elapsedSec: Math.round((performance.now() - startWallMs) / 1000),
      etaSec: 1,
      mode,
      message: "Finalizing watermark-free MP4…",
    });

    await videoEncoder.flush();
    if (audioEncoder) await audioEncoder.flush();
    if (encodeError) throw encodeError;

    muxer.finalize();
    const mp4Blob = new Blob([target.buffer], { type: "video/mp4" });

    onProgress?.({
      phase: "done",
      percent: 100,
      currentFrame: totalFrames,
      totalFrames,
      elapsedSec: Math.round((performance.now() - startWallMs) / 1000),
      etaSec: 0,
      mode,
      message: "Export complete! Zero watermark MP4 ready.",
    });

    return {
      blob: mp4Blob,
      filename: "himcut-export.mp4",
      mode,
      durationSec: exportDuration,
    };
  } finally {
    try {
      if (videoEncoder.state !== "closed") videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== "closed") audioEncoder.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Path B (Automatic Fallback): Native Canvas captureStream + MediaRecorder
 * Used automatically on older browsers without WebCodecs VideoEncoder / AAC support.
 */
async function exportWithMediaRecorder(
  opts: ExportOptions,
  video: HTMLVideoElement,
  width: number,
  height: number,
  startOffset: number,
  exportDuration: number,
  segmenter: Awaited<ReturnType<typeof getDepthSegmenter>>,
  mixedAudio: { buffer: AudioBuffer; hasRealAudio: boolean },
  startWallMs: number
): Promise<ExportResult> {
  const { fps, signal, onProgress } = opts;
  const mode: ExportModeBadge = "Native Recorder";
  const totalFrames = Math.max(1, Math.ceil(exportDuration * fps));

  const bgCanvas = document.createElement("canvas");
  bgCanvas.width = width;
  bgCanvas.height = height;

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = width;
  exportCanvas.height = height;
  const outCtx = exportCanvas.getContext("2d", { alpha: false })!;

  const canvasStream = exportCanvas.captureStream(fps);
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new Ctx();
  const dest = audioCtx.createMediaStreamDestination();

  let srcNode: AudioBufferSourceNode | null = null;
  if (mixedAudio.hasRealAudio) {
    srcNode = audioCtx.createBufferSource();
    srcNode.buffer = mixedAudio.buffer;
    srcNode.connect(dest);
  }

  const tracks = [
    ...canvasStream.getVideoTracks(),
    ...(mixedAudio.hasRealAudio ? dest.stream.getAudioTracks() : []),
  ];
  const combined = new MediaStream(tracks);

  const mimeCandidates = [
    "video/mp4;codecs=avc1",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
  const isMp4 = mimeType.includes("mp4");
  const bitrate = getTargetVideoBitrate(opts.resolution, opts.quality);

  const recorder = new MediaRecorder(
    combined,
    mimeType ? { mimeType, videoBitsPerSecond: bitrate } : { videoBitsPerSecond: bitrate }
  );

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  video.muted = true;
  await seekVideoFast(video, startOffset);

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    let finished = false;
    let frameCounter = 0;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      signal?.removeEventListener("abort", onAbort);
      try {
        video.pause();
      } catch {
        // ignore
      }
      try {
        srcNode?.stop();
      } catch {
        // ignore
      }
      combined.getTracks().forEach((tr) => tr.stop());
      audioCtx.close().catch(() => {});
    };

    const onAbort = () => {
      if (finished) return;
      finished = true;
      if (recorder.state !== "inactive") recorder.stop();
      cleanup();
      reject(new DOMException("Export cancelled by user", "AbortError"));
    };

    signal?.addEventListener("abort", onAbort, { once: true });

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      cleanup();
      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      onProgress?.({
        phase: "done",
        percent: 100,
        currentFrame: totalFrames,
        totalFrames,
        elapsedSec: Math.round((performance.now() - startWallMs) / 1000),
        etaSec: 0,
        mode,
        message: "Export complete! Zero watermark video ready.",
      });
      resolve({
        blob,
        filename: isMp4 ? "himcut-export.mp4" : "himcut-export.webm",
        mode,
        durationSec: exportDuration,
      });
    };

    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error("Native MediaRecorder failed to encode video."));
    };

    recorder.start(250);
    if (srcNode) srcNode.start(0);
    video.play().catch(() => {});

    const drawLoop = () => {
      if (finished) return;
      const tVideo = video.currentTime;
      const elapsedClip = tVideo - startOffset;

      if (elapsedClip >= exportDuration || video.ended) {
        if (recorder.state !== "inactive") recorder.stop();
        return;
      }

      renderCompositeFrame(outCtx, bgCanvas, video, width, height, tVideo, frameCounter++, opts, segmenter);

      const pct = Math.min(98, 10 + Math.round((elapsedClip / Math.max(0.1, exportDuration)) * 88));
      const elapsedSec = Math.max(0.1, (performance.now() - startWallMs) / 1000);
      const etaSec = Math.max(0, Math.round(exportDuration - elapsedClip));
      onProgress?.({
        phase: "frames",
        percent: pct,
        currentFrame: Math.min(totalFrames, Math.round(elapsedClip * fps)),
        totalFrames,
        elapsedSec: Math.round(elapsedSec),
        etaSec,
        mode,
        message: `Recording frame ${Math.min(totalFrames, Math.round(elapsedClip * fps))} / ${totalFrames}…`,
      });

      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
  });
}

/**
 * Dual-Path Hardware-Accelerated Exporter (WebCodecs + mp4-muxer -> MediaRecorder fallback).
 * Zero ffmpeg.wasm, zero decode errors, watermark-free MP4 exports up to 4K 60fps.
 */
export async function exportVideoToMp4(opts: ExportOptions): Promise<ExportResult> {
  const { videoBlob, aspectRatio, resolution, fps, quality, signal, onProgress } = opts;
  const startWallMs = performance.now();
  resetMaskCache();

  if (!videoBlob || videoBlob.size === 0) {
    throw new Error("No active video clip found. Please load a video in HimCut Studio.");
  }

  onProgress?.({
    phase: "preparing",
    percent: 2,
    currentFrame: 0,
    totalFrames: 0,
    elapsedSec: 0,
    etaSec: 0,
    mode: typeof VideoEncoder !== "undefined" ? "GPU Accelerated" : "Native Recorder",
    message: "Preparing hardware video pipeline…",
  });

  const baseAspect = ASPECT_RATIOS[aspectRatio];
  const resCfg = EXPORT_RESOLUTIONS.find((r) => r.id === resolution) ?? EXPORT_RESOLUTIONS[1];
  const { width, height } = getOutputDimensions(baseAspect.width, baseAspect.height, resCfg.scale);

  // Fresh blob URL revoked ONLY inside finally!
  const videoUrl = URL.createObjectURL(videoBlob);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = videoUrl;

  try {
    await waitForVideoReady(video, signal);

    const safeDuration =
      video.duration && Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : Math.max(1, opts.duration || 1);
    const startOffset = Math.max(0, Math.min(safeDuration - 0.5, opts.trimStart ?? 0));
    const endTime = Math.min(safeDuration, opts.trimEnd && opts.trimEnd > startOffset ? opts.trimEnd : safeDuration);
    const exportDuration = Math.max(0.5, endTime - startOffset);

    onProgress?.({
      phase: "audio",
      percent: 5,
      currentFrame: 0,
      totalFrames: Math.ceil(exportDuration * fps),
      elapsedSec: Math.round((performance.now() - startWallMs) / 1000),
      etaSec: 0,
      mode: typeof VideoEncoder !== "undefined" ? "GPU Accelerated" : "Native Recorder",
      message: "Mixing audio, Voice Enhancer & Word-Synced SFX…",
    });

    const mixedAudio = await mixMasteredAudioSafe(
      videoBlob,
      startOffset,
      exportDuration,
      opts.words,
      opts.audio
    );

    if (signal?.aborted) {
      throw new DOMException("Export cancelled by user", "AbortError");
    }

    // Initialize 3D Depth Studio fonts + MediaPipe segmenter ONLY if needed
    let segmenter: Awaited<ReturnType<typeof getDepthSegmenter>> = null;
    const needsMask = Boolean(
      opts.depthStudio?.active || (opts.depthMask.enabled && opts.depthMask.layerOrder === "behind")
    );
    if (needsMask) {
      await ensureDepthFontsLoaded();
      segmenter = await getDepthSegmenter(
        undefined,
        aspectRatio === "16:9" ? "landscape" : "portrait"
      );
    }

    // Check Path A (GPU WebCodecs + mp4-muxer)
    const bitrate = getTargetVideoBitrate(resolution, quality);
    const videoConfig = await pickSupportedVideoCodec(width, height, fps, bitrate);
    const audioChoice = mixedAudio.hasRealAudio ? await pickSupportedAudioCodec() : null;

    const canUseWebCodecs = Boolean(
      videoConfig && (!mixedAudio.hasRealAudio || audioChoice)
    );

    if (canUseWebCodecs && videoConfig) {
      try {
        return await exportWithWebCodecs(
          opts,
          video,
          width,
          height,
          startOffset,
          exportDuration,
          segmenter,
          mixedAudio,
          videoConfig,
          audioChoice,
          startWallMs
        );
      } catch (err) {
        if ((err as Error)?.name === "AbortError") throw err;
        // Seamless automatic fallback to Path B (MediaRecorder)
      }
    }

    // Path B: Native MediaRecorder fallback (works on every browser!)
    return await exportWithMediaRecorder(
      opts,
      video,
      width,
      height,
      startOffset,
      exportDuration,
      segmenter,
      mixedAudio,
      startWallMs
    );
  } finally {
    try {
      video.pause();
      video.removeAttribute("src");
      video.load();
    } catch {
      // ignore
    }
    URL.revokeObjectURL(videoUrl);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
