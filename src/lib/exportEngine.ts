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
} from "@/lib/depthMasker";
import { ensureDepthFontsLoaded, renderDepth3DComposite } from "@/lib/depth3DEngine";
import { buildVoiceEnhancerChain } from "@/lib/voiceEnhancer";
import { scheduleSfxOnContext } from "@/lib/sfxEngine";
import { getOutputDimensions } from "@/lib/utils";
import { extractAudioFromBlob, buildSilentAudioBuffer } from "@/lib/audioExtract";

export type ExportBitrateQuality = "standard" | "high" | "ultra";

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
  fileName?: string;
  signal?: AbortSignal;
  onProgress?: (state: {
    phase: "preparing" | "audio" | "frames" | "encoding" | "done";
    percent: number;
    currentFrame: number;
    totalFrames: number;
    etaSec: number;
    message: string;
  }) => void;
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
  const dx = (targetW - drawW) / 2 + (crop.offsetX / 100) * Math.max(maxOffsetX, targetW * 0.15);
  const dy = (targetH - drawH) / 2 + (crop.offsetY / 100) * Math.max(maxOffsetY, targetH * 0.15);

  ctx.save();
  ctx.filter = buildCanvasFilter(relight);
  ctx.drawImage(video, dx, dy, drawW, drawH);
  ctx.restore();

  drawRelightOverlays(ctx, targetW, targetH, relight);
}

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Uint8Array {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const dataSize = length * numChannels * bytesPerSample;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(out);
}

async function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  const clamped = Math.max(0, Math.min(video.duration || timeSec, timeSec));
  if (Math.abs(video.currentTime - clamped) < 0.002) return;
  await new Promise<void>((resolve) => {
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      resolve();
    };
    const timer = setTimeout(() => {
      video.removeEventListener("seeked", onSeeked);
      resolve();
    }, 1500);
    video.addEventListener("seeked", () => {
      clearTimeout(timer);
      onSeeked();
    }, { once: true });
    video.currentTime = clamped;
  });
}

async function loadFfmpegInstance() {
  const { FFmpeg } = await import("@ffmpeg/ffmpeg");
  const { toBlobURL } = await import("@ffmpeg/util");
  const ffmpeg = new FFmpeg();

  // Check if local self-hosted /ffmpeg core exists first (zero external CDN issues!)
  let baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";
  try {
    const head = await fetch("/ffmpeg/ffmpeg-core.js", { method: "HEAD" });
    if (head.ok) {
      baseURL = `${window.location.origin}/ffmpeg`;
    }
  } catch {
    // Use CDN fallback
  }

  const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript");
  const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm");
  await ffmpeg.load({ coreURL, wasmURL });
  return ffmpeg;
}

/**
 * Deterministic 100% client-side, watermark-free MP4 export:
 * Canvas 2D + Relight + MediaPipe 3D Mask + Animated Captions + OfflineAudioContext Voice/SFX -> H.264/AAC MP4.
 */
export async function exportVideoToMp4(opts: ExportOptions): Promise<Blob> {
  const {
    videoBlob,
    aspectRatio,
    resolution,
    fps,
    quality,
    words,
    style,
    depthMask,
    depthStudio,
    audio,
    relight,
    crop,
    signal,
    onProgress,
  } = opts;

  const checkAbort = () => {
    if (signal?.aborted) {
      throw new DOMException("Export cancelled by user", "AbortError");
    }
  };

  onProgress?.({
    phase: "preparing",
    percent: 2,
    currentFrame: 0,
    totalFrames: 0,
    etaSec: 0,
    message: "Loading video & ffmpeg.wasm encoder…",
  });

  const baseAspect = ASPECT_RATIOS[aspectRatio];
  const resCfg = EXPORT_RESOLUTIONS.find((r) => r.id === resolution) ?? EXPORT_RESOLUTIONS[1];
  const { width, height } = getOutputDimensions(baseAspect.width, baseAspect.height, resCfg.scale);

  // Load source video element
  const videoUrl = URL.createObjectURL(videoBlob);
  const video = document.createElement("video");
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not decode source video file."));
    });
    checkAbort();

    const startOffset = Math.max(0, opts.trimStart ?? 0);
    const endTime = Math.min(video.duration || opts.duration, opts.trimEnd ?? (video.duration || opts.duration));
    const exportDuration = Math.max(0.5, endTime - startOffset);
    const totalFrames = Math.max(1, Math.ceil(exportDuration * fps));

    // Render mastered Voice + Word-Synced SFX via OfflineAudioContext
    onProgress?.({
      phase: "audio",
      percent: 6,
      currentFrame: 0,
      totalFrames,
      etaSec: 0,
      message: "Mixing studio voice enhancer & word-synced SFX…",
    });

    let sourceBuffer: AudioBuffer;
    try {
      const extracted = await extractAudioFromBlob(videoBlob, 10);
      sourceBuffer = extracted.stereoBuffer;
    } catch {
      sourceBuffer = buildSilentAudioBuffer(exportDuration);
    }
    checkAbort();

    const sampleRate = 48000;
    const offlineLen = Math.max(1, Math.ceil(exportDuration * sampleRate));
    const offline = new OfflineAudioContext(2, offlineLen, sampleRate);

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
    srcNode.start(0, startOffset, exportDuration);

    // Schedule procedural SFX synced precisely to word timestamps
    const sfxVol = Math.max(0, Math.min(1, audio.sfxVolume / 100));
    if (sfxVol > 0.01) {
      words.forEach((w) => {
        if (w.sfx && w.start >= startOffset && w.start <= endTime) {
          scheduleSfxOnContext(offline, offline.destination, w.sfx, w.start - startOffset, sfxVol);
        }
      });
    }

    const mixedAudioBuffer = await offline.startRendering();
    const wavBytes = encodeWavFromAudioBuffer(mixedAudioBuffer);
    checkAbort();

    // Initialize optional 3D depth mask segmenter + fonts
    let segmenter = null;
    if (depthStudio?.active || (depthMask.enabled && depthMask.layerOrder === "behind")) {
      onProgress?.({
        phase: "preparing",
        percent: 10,
        currentFrame: 0,
        totalFrames,
        etaSec: 0,
        message: "Loading 3D Depth Studio fonts & AI portrait mask…",
      });
      await ensureDepthFontsLoaded();
      segmenter = await getDepthSegmenter(
        undefined,
        aspectRatio === "16:9" ? "landscape" : "portrait"
      );
    }

    const ffmpeg = await loadFfmpegInstance();
    checkAbort();

    await ffmpeg.writeFile("audio.wav", wavBytes);

    // Prepare rendering canvases
    const bgCanvas = document.createElement("canvas");
    bgCanvas.width = width;
    bgCanvas.height = height;
    const bgCtx = bgCanvas.getContext("2d")!;

    const outCanvas = document.createElement("canvas");
    outCanvas.width = width;
    outCanvas.height = height;
    const outCtx = outCanvas.getContext("2d")!;

    // Render deterministic frames to JPEG sequence in FFmpeg virtual FS
    const startWall = performance.now();
    const frameQuality = quality === "ultra" ? 0.94 : quality === "high" ? 0.88 : 0.8;

    for (let f = 0; f < totalFrames; f++) {
      checkAbort();
      const tLocal = f / fps;
      const tVideo = startOffset + tLocal;

      await seekVideo(video, tVideo);

      // Stage 1: Video frame + Crop + Relight/Color Grade
      drawCroppedVideoFrame(bgCtx, video, width, height, crop, relight);

      // Stages 2-4: Shared Dual-Layer 3D Depth Studio Engine (never export debug matte!)
      if (depthStudio?.active) {
        renderDepth3DComposite(
          outCtx,
          bgCanvas,
          width,
          height,
          words,
          depthStudio,
          { ...depthMask, showMaskPreview: false },
          segmenter,
          tVideo,
          tVideo * 1000,
          style.wordsPerLine
        );
      } else {
        outCtx.drawImage(bgCanvas, 0, 0);

        if (depthMask.enabled && depthMask.layerOrder === "behind" && segmenter) {
          const prevBounds = getLatestSubjectBounds();
          const autoPos =
            depthMask.autoPosition && prevBounds.found
              ? {
                  xPct: Math.round(Math.max(30, Math.min(70, prevBounds.centerX * 100))),
                  yPct: prevBounds.recommendedPosY,
                  scaleMult: prevBounds.recommendedScale,
                }
              : undefined;
          renderCaptionsOnCanvas(outCtx, width, height, words, style, tVideo, autoPos);
          drawForegroundSubjectCutout(
            outCtx,
            bgCanvas,
            width,
            height,
            segmenter,
            { ...depthMask, showMaskPreview: false },
            tVideo * 1000
          );
        } else {
          renderCaptionsOnCanvas(outCtx, width, height, words, style, tVideo);
        }
      }

      const frameBlob = await new Promise<Blob>((resolve, reject) => {
        outCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Frame capture failed"))),
          "image/jpeg",
          frameQuality
        );
      });
      const frameBytes = new Uint8Array(await frameBlob.arrayBuffer());
      const frameName = `frame_${String(f).padStart(6, "0")}.jpg`;
      await ffmpeg.writeFile(frameName, frameBytes);

      const elapsedSec = (performance.now() - startWall) / 1000;
      const fpsRate = elapsedSec > 0 ? (f + 1) / elapsedSec : 1;
      const etaSec = Math.max(0, Math.round((totalFrames - f - 1) / Math.max(0.2, fpsRate)));
      const percent = 12 + Math.round(((f + 1) / totalFrames) * 68);

      onProgress?.({
        phase: "frames",
        percent,
        currentFrame: f + 1,
        totalFrames,
        etaSec,
        message: `Rendering frame ${f + 1} / ${totalFrames} (${width}×${height} @ ${fps}fps)`,
      });
    }

    checkAbort();

    onProgress?.({
      phase: "encoding",
      percent: 82,
      currentFrame: totalFrames,
      totalFrames,
      etaSec: 5,
      message: "Encoding watermark-free H.264 + AAC MP4…",
    });

    const crf = quality === "ultra" ? "16" : quality === "high" ? "20" : "24";
    const preset = quality === "ultra" ? "medium" : "veryfast";

    ffmpeg.on("progress", ({ progress }) => {
      const p = Math.min(99, 82 + Math.round(progress * 17));
      onProgress?.({
        phase: "encoding",
        percent: p,
        currentFrame: totalFrames,
        totalFrames,
        etaSec: 2,
        message: `Muxing final MP4 (${Math.round(progress * 100)}%)…`,
      });
    });

    await ffmpeg.exec([
      "-framerate",
      String(fps),
      "-i",
      "frame_%06d.jpg",
      "-i",
      "audio.wav",
      "-c:v",
      "libx264",
      "-preset",
      preset,
      "-crf",
      crf,
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      "-shortest",
      "output.mp4",
    ]);

    const data = await ffmpeg.readFile("output.mp4");
    const outputBytes =
      data instanceof Uint8Array
        ? new Uint8Array(data)
        : new TextEncoder().encode(String(data));
    const mp4Blob = new Blob([outputBytes], { type: "video/mp4" });

    // Clean up virtual filesystem
    try {
      ffmpeg.terminate();
    } catch {
      // Ignore cleanup errors
    }

    onProgress?.({
      phase: "done",
      percent: 100,
      currentFrame: totalFrames,
      totalFrames,
      etaSec: 0,
      message: "Export complete! Zero watermark MP4 ready.",
    });

    return mp4Blob;
  } finally {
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
