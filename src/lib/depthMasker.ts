import type { DepthMaskSettings, SubjectBounds } from "@/types/studio";
import { hexToRgba } from "@/lib/utils";

type SegmenterInstance = {
  segmentForVideo: (
    image: HTMLVideoElement | HTMLCanvasElement,
    timestampMs: number
  ) => {
    confidenceMasks?: Array<{
      getAsFloat32Array: () => Float32Array;
      width: number;
      height: number;
      close?: () => void;
    }>;
    close?: () => void;
  };
  close: () => void;
};

let portraitPromise: Promise<SegmenterInstance> | null = null;
let landscapePromise: Promise<SegmenterInstance> | null = null;
let loadError: string | null = null;

const LOCAL_WASM_PATH = "/mediapipe/wasm";
const CDN_WASM_PATH = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const LOCAL_MODEL_PORTRAIT = "/mediapipe/selfie_segmenter.tflite";
const LOCAL_MODEL_LANDSCAPE = "/mediapipe/selfie_segmenter_landscape.tflite";
const CDN_MODEL_PORTRAIT =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite";
const CDN_MODEL_LANDSCAPE =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/1/selfie_segmenter_landscape.tflite";

async function headOk(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getDepthSegmenter(
  onStatus?: (msg: string) => void,
  variant: "portrait" | "landscape" = "portrait"
): Promise<SegmenterInstance | null> {
  if (typeof window === "undefined") return null;

  const existing = variant === "landscape" ? landscapePromise : portraitPromise;
  if (existing) return existing;

  const promise = (async () => {
    try {
      onStatus?.("Loading local MediaPipe 3D Vision runtime…");
      const vision = await import("@mediapipe/tasks-vision");
      const useLocalWasm = await headOk(`${LOCAL_WASM_PATH}/vision_wasm_internal.js`);
      const wasmRoot = useLocalWasm ? LOCAL_WASM_PATH : CDN_WASM_PATH;
      const fileset = await vision.FilesetResolver.forVisionTasks(wasmRoot);

      const localModel = variant === "landscape" ? LOCAL_MODEL_LANDSCAPE : LOCAL_MODEL_PORTRAIT;
      const cdnModel = variant === "landscape" ? CDN_MODEL_LANDSCAPE : CDN_MODEL_PORTRAIT;
      const useLocalModel = await headOk(localModel);
      const modelAssetPath = useLocalModel ? localModel : cdnModel;

      onStatus?.(
        useLocalModel
          ? `Initializing local HD ${variant} AI portrait mask…`
          : `Downloading ${variant} AI portrait model…`
      );

      const tryCreate = async (delegate: "GPU" | "CPU") =>
        vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath,
            delegate,
          },
          runningMode: "VIDEO",
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        });

      let instance: SegmenterInstance;
      try {
        instance = (await tryCreate("GPU")) as unknown as SegmenterInstance;
      } catch {
        instance = (await tryCreate("CPU")) as unknown as SegmenterInstance;
      }

      loadError = null;
      onStatus?.(`HD 3D Mask active (${useLocalModel ? "Local AI" : "Cloud AI"} • Edge-Snap ON)`);
      return instance;
    } catch (err) {
      loadError = err instanceof Error ? err.message : "Failed to initialize 3D mask model";
      if (variant === "landscape") landscapePromise = null;
      else portraitPromise = null;
      onStatus?.(loadError);
      throw err;
    }
  })();

  if (variant === "landscape") landscapePromise = promise;
  else portraitPromise = promise;

  try {
    return await promise;
  } catch {
    return null;
  }
}

export function getLastMaskError(): string | null {
  return loadError;
}

// Reusable offscreen buffers for zero-GC 60fps high-quality compositing
let fastInput256Canvas: HTMLCanvasElement | null = null;
let maskRawCanvas: HTMLCanvasElement | null = null;
let maskGuideCanvas: HTMLCanvasElement | null = null;
let maskRefinedCanvas: HTMLCanvasElement | null = null;
let maskBlurCanvas: HTMLCanvasElement | null = null;
let cutoutCanvas: HTMLCanvasElement | null = null;
let haloCanvas: HTMLCanvasElement | null = null;
let prevMaskProb: Float32Array | null = null;
let lastMonotonicTs = 1;
let hasCachedMask = false;

export function resetMaskCache() {
  prevMaskProb = null;
  hasCachedMask = false;
}
let latestBounds: SubjectBounds = {
  found: false,
  centerX: 0.5,
  headTopY: 0.25,
  headBottomY: 0.5,
  shoulderY: 0.58,
  subjectWidth: 0.45,
  bgLuminance: 0.2,
  recommendedPosY: 28,
  recommendedScale: 1,
};

export function getLatestSubjectBounds(): SubjectBounds {
  return latestBounds;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Analyzes the MediaPipe foreground confidence mask to locate the speaker's exact
 * crown, face center, shoulder span, and background luminance behind the head.
 * Returns recommendedPosY & recommendedScale so captions sit majestically behind
 * the head WITHOUT ever hiding behind it!
 */
export function computeSubjectBounds(
  maskProb: Float32Array,
  maskW: number,
  maskH: number,
  threshold: number,
  sourceCanvas: HTMLCanvasElement
): SubjectBounds {
  let minY = maskH;
  let maxY = 0;
  let minX = maskW;
  let maxX = 0;
  let count = 0;
  let sumX = 0;

  for (let y = 0; y < maskH; y++) {
    const rowOff = y * maskW;
    for (let x = 0; x < maskW; x++) {
      if (maskProb[rowOff + x] >= threshold) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        sumX += x;
        count++;
      }
    }
  }

  if (count < maskW * maskH * 0.04) {
    return {
      found: false,
      centerX: 0.5,
      headTopY: 0.26,
      headBottomY: 0.5,
      shoulderY: 0.56,
      subjectWidth: 0.45,
      bgLuminance: 0.2,
      recommendedPosY: 28,
      recommendedScale: 1,
    };
  }

  // Estimate head-crown horizontal center (top 22% of detected silhouette)
  const headCutY = Math.min(maskH - 1, minY + Math.max(8, Math.round((maxY - minY) * 0.24)));
  let headMinX = maskW;
  let headMaxX = 0;
  let headSumX = 0;
  let headCnt = 0;
  for (let y = minY; y <= headCutY; y++) {
    const rowOff = y * maskW;
    for (let x = 0; x < maskW; x++) {
      if (maskProb[rowOff + x] >= threshold) {
        if (x < headMinX) headMinX = x;
        if (x > headMaxX) headMaxX = x;
        headSumX += x;
        headCnt++;
      }
    }
  }

  const headTopY = minY / maskH;
  const centerX = headCnt > 10 ? headSumX / headCnt / maskW : sumX / count / maskW;
  const headWidthNorm = headCnt > 10 ? (headMaxX - headMinX) / maskW : (maxX - minX) / maskW * 0.5;
  const subjectWidth = (maxX - minX) / maskW;

  // Estimate background luminance behind the head band (avoiding subject pixels)
  let bgLum = 0.22;
  try {
    const sw = Math.min(64, sourceCanvas.width);
    const sh = Math.min(64, sourceCanvas.height);
    if (!maskGuideCanvas) maskGuideCanvas = document.createElement("canvas");
    if (maskGuideCanvas.width !== sw || maskGuideCanvas.height !== sh) {
      maskGuideCanvas.width = sw;
      maskGuideCanvas.height = sh;
    }
    const gCtx = maskGuideCanvas.getContext("2d", { willReadFrequently: true })!;
    gCtx.drawImage(sourceCanvas, 0, 0, sw, sh);
    const pixels = gCtx.getImageData(0, 0, sw, sh).data;
    let lumSum = 0;
    let lumCnt = 0;
    const bandTop = Math.max(0, Math.floor(headTopY * sh) - 8);
    const bandBot = Math.min(sh - 1, Math.floor((headTopY + 0.16) * sh));
    for (let y = bandTop; y <= bandBot; y++) {
      for (let x = 0; x < sw; x++) {
        const mx = Math.min(maskW - 1, Math.floor((x / sw) * maskW));
        const my = Math.min(maskH - 1, Math.floor((y / sh) * maskH));
        if (maskProb[my * maskW + mx] < 0.25) {
          const idx = (y * sw + x) * 4;
          lumSum += (0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]) / 255;
          lumCnt++;
        }
      }
    }
    if (lumCnt > 12) bgLum = lumSum / lumCnt;
  } catch {
    // ignore readback issues
  }

  // Place giant hero word slightly overlapping the crown/top of hair so:
  // - Lead words & top 35% of hero float CLEARLY above the head (never hidden!)
  // - Lower 20–30% tucks naturally behind hair/shoulders for cinematic 3D depth!
  const recommendedPosY = Math.round(Math.max(15, Math.min(46, headTopY * 100 - 3)));
  // Scale hero width wide enough to peek gracefully around BOTH sides of the head
  const recommendedScale = Number(
    Math.max(0.88, Math.min(1.42, 0.92 + headWidthNorm * 0.95)).toFixed(2)
  );

  return {
    found: true,
    centerX: Number(centerX.toFixed(3)),
    headTopY: Number(headTopY.toFixed(3)),
    headBottomY: Number(Math.min(0.9, headTopY + 0.24).toFixed(3)),
    shoulderY: Number(Math.min(0.95, headTopY + 0.32).toFixed(3)),
    subjectWidth: Number(subjectWidth.toFixed(3)),
    bgLuminance: Number(bgLum.toFixed(2)),
    recommendedPosY,
    recommendedScale,
  };
}

/**
 * Fast Joint-Bilateral Luminance-Edge Refinement:
 * Snaps the low-res 256×256 MediaPipe mask contour tightly onto real crisp HD
 * video edges so hair/shoulders NEVER look blocky or pixelated at 1080p/4K!
 */
function refineMaskEdgesJointBilateral(
  probBuf: Float32Array,
  maskW: number,
  maskH: number,
  sourceCanvas: HTMLCanvasElement,
  threshold: number,
  strength: number
): HTMLCanvasElement {
  // Refine at balanced crisp intermediate res (max 360px side) -> silky 60fps + ultra-sharp edges!
  const aspect = sourceCanvas.width / Math.max(1, sourceCanvas.height);
  const rw = aspect >= 1 ? 384 : Math.round(384 * aspect);
  const rh = aspect >= 1 ? Math.round(384 / aspect) : 384;

  if (!maskRefinedCanvas) maskRefinedCanvas = document.createElement("canvas");
  if (maskRefinedCanvas.width !== rw || maskRefinedCanvas.height !== rh) {
    maskRefinedCanvas.width = rw;
    maskRefinedCanvas.height = rh;
  }
  const rCtx = maskRefinedCanvas.getContext("2d", { willReadFrequently: true })!;

  // Draw crisp downsampled source RGB guide
  if (!maskGuideCanvas) maskGuideCanvas = document.createElement("canvas");
  if (maskGuideCanvas.width !== rw || maskGuideCanvas.height !== rh) {
    maskGuideCanvas.width = rw;
    maskGuideCanvas.height = rh;
  }
  const gCtx = maskGuideCanvas.getContext("2d", { willReadFrequently: true })!;
  gCtx.drawImage(sourceCanvas, 0, 0, rw, rh);
  const guide = gCtx.getImageData(0, 0, rw, rh).data;

  // Bilinearly upsample raw probability map into ImageData
  const outImg = rCtx.createImageData(rw, rh);
  const out = outImg.data;
  const band = Math.max(0.05, 0.14 - (strength / 100) * 0.08);
  const refineOn = strength >= 10;
  const sigmaColorSq = 2 * Math.pow(24 + (100 - strength) * 0.35, 2);

  // First compute bilinear base probability at (rw, rh)
  const upProb = new Float32Array(rw * rh);
  for (let y = 0; y < rh; y++) {
    const sy = ((y + 0.5) / rh) * maskH - 0.5;
    const y0 = Math.max(0, Math.min(maskH - 1, Math.floor(sy)));
    const y1 = Math.min(maskH - 1, y0 + 1);
    const fy = Math.max(0, sy - y0);

    for (let x = 0; x < rw; x++) {
      const sx = ((x + 0.5) / rw) * maskW - 0.5;
      const x0 = Math.max(0, Math.min(maskW - 1, Math.floor(sx)));
      const x1 = Math.min(maskW - 1, x0 + 1);
      const fx = Math.max(0, sx - x0);

      const p00 = probBuf[y0 * maskW + x0];
      const p10 = probBuf[y0 * maskW + x1];
      const p01 = probBuf[y1 * maskW + x0];
      const p11 = probBuf[y1 * maskW + x1];

      const top = p00 + (p10 - p00) * fx;
      const bot = p01 + (p11 - p01) * fx;
      upProb[y * rw + x] = top + (bot - top) * fy;
    }
  }

  // Only run bilateral snapping inside the uncertain edge transition zone (super fast!)
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const idx = y * rw + x;
      let p = upProb[idx];

      if (refineOn && p > 0.08 && p < 0.92 && x > 1 && x < rw - 2 && y > 1 && y < rh - 2) {
        const cOff = idx * 4;
        const cr = guide[cOff];
        const cg = guide[cOff + 1];
        const cb = guide[cOff + 2];

        let wSum = 1.0;
        let pSum = p;

        // Compact 8-neighbor cross+diagonal bilateral filter at radius 2
        const offsets = [
          [-2, 0], [2, 0], [0, -2], [0, 2],
          [-1, -1], [1, -1], [-1, 1], [1, 1],
        ];
        for (let k = 0; k < offsets.length; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          const nIdx = ny * rw + nx;
          const nOff = nIdx * 4;
          const dr = guide[nOff] - cr;
          const dg = guide[nOff + 1] - cg;
          const db = guide[nOff + 2] - cb;
          const distSq = dr * dr + dg * dg + db * db;
          const w = Math.exp(-distSq / sigmaColorSq);
          wSum += w;
          pSum += upProb[nIdx] * w;
        }
        p = pSum / wSum;
      }

      const alpha = smoothstep(threshold - band, threshold + band, p);
      const o = idx * 4;
      out[o] = 255;
      out[o + 1] = 255;
      out[o + 2] = 255;
      out[o + 3] = Math.round(alpha * 255);
    }
  }

  rCtx.putImageData(outImg, 0, 0);
  return maskRefinedCanvas;
}

/**
 * Composites Layer 3 (razor-sharp foreground speaker cutout) ON TOP of 3D captions:
 * - Adaptive Temporal EMA stabilization (locks edges smoothly while avoiding ghosting on fast turns)
 * - Joint-Bilateral HD RGB edge snapping (eliminates 256×256 pixelation/blockiness!)
 * - Depth-separation shadow cast onto the 3D text behind the speaker
 * - Optional studio colored rim-light glow hugging hair & shoulders
 */
export function drawForegroundSubjectCutout(
  targetCtx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  segmenter: SegmenterInstance,
  settings: DepthMaskSettings,
  timestampMs: number,
  perf?: { fast256?: boolean; reusePrevMask?: boolean }
): { ok: boolean; bounds: SubjectBounds } {
  try {
    const reuse = Boolean(perf?.reusePrevMask && hasCachedMask && maskBlurCanvas && latestBounds.found);

    if (!reuse) {
      const monoTs = timestampMs > lastMonotonicTs ? timestampMs : lastMonotonicTs + 16;
      lastMonotonicTs = monoTs;

      // Feed downscaled 256×256 canvas to MediaPipe during export (3x–5x faster, identical precision!)
      let segInput: HTMLCanvasElement = sourceCanvas;
      if (perf?.fast256) {
        if (!fastInput256Canvas) {
          fastInput256Canvas = document.createElement("canvas");
          fastInput256Canvas.width = 256;
          fastInput256Canvas.height = 256;
        }
        const fCtx = fastInput256Canvas.getContext("2d")!;
        fCtx.drawImage(sourceCanvas, 0, 0, 256, 256);
        segInput = fastInput256Canvas;
      }

      const result = segmenter.segmentForVideo(segInput, monoTs);
      const conf = result.confidenceMasks?.[0];
      if (!conf) {
        result.close?.();
        return { ok: false, bounds: latestBounds };
      }

      const maskW = conf.width;
      const maskH = conf.height;
      const data = conf.getAsFloat32Array();
      const len = data.length;

      // Motion-adaptive EMA smoothing: heavy smoothing on static pixels, fast tracking on movement!
      const baseSmooth = Math.max(0, Math.min(0.85, settings.temporalSmoothing ?? 0.5));
      if (!prevMaskProb || prevMaskProb.length !== len) {
        prevMaskProb = new Float32Array(data);
      } else if (baseSmooth > 0) {
        for (let i = 0; i < len; i++) {
          const diff = Math.abs(data[i] - prevMaskProb[i]);
          const adaptiveKeep = diff > 0.35 ? baseSmooth * 0.2 : baseSmooth;
          prevMaskProb[i] = prevMaskProb[i] * adaptiveKeep + data[i] * (1 - adaptiveKeep);
        }
      } else {
        prevMaskProb.set(data);
      }

      const thresh = Math.max(0.08, Math.min(0.92, settings.threshold));
      const refineStrength = settings.edgeRefinement ?? 82;

      // Run subject bounds & joint-bilateral refinement against full aspect-matched sourceCanvas
      // (MediaPipe still runs on the fast 256×256 tensor, while edges snap cleanly to true aspect!)
      latestBounds = computeSubjectBounds(prevMaskProb, maskW, maskH, thresh, sourceCanvas);

      if (!maskRawCanvas) maskRawCanvas = document.createElement("canvas");
      const refined = refineMaskEdgesJointBilateral(
        prevMaskProb,
        maskW,
        maskH,
        sourceCanvas,
        thresh,
        refineStrength
      );

      conf.close?.();
      result.close?.();

      // Scale + crisp feather onto target size
      if (!maskBlurCanvas) maskBlurCanvas = document.createElement("canvas");
      if (maskBlurCanvas.width !== targetWidth || maskBlurCanvas.height !== targetHeight) {
        maskBlurCanvas.width = targetWidth;
        maskBlurCanvas.height = targetHeight;
      }
      const bCtx = maskBlurCanvas.getContext("2d")!;
      bCtx.clearRect(0, 0, targetWidth, targetHeight);
      bCtx.save();
      bCtx.imageSmoothingEnabled = true;
      bCtx.imageSmoothingQuality = "high";
      const pxFeather = Math.max(0, Math.min(10, settings.feather * 0.45));
      if (pxFeather > 0.2) {
        bCtx.filter = `blur(${pxFeather.toFixed(1)}px)`;
      }
      bCtx.drawImage(refined, 0, 0, targetWidth, targetHeight);
      bCtx.restore();
      hasCachedMask = true;
    }

    if (!maskBlurCanvas) {
      return { ok: false, bounds: latestBounds };
    }

    // Matte Preview Mode (with AI head-crown guide line!)
    if (settings.showMaskPreview) {
      targetCtx.save();
      targetCtx.fillStyle = "rgba(5,5,10,0.88)";
      targetCtx.fillRect(0, 0, targetWidth, targetHeight);
      targetCtx.drawImage(maskBlurCanvas, 0, 0, targetWidth, targetHeight);
      if (latestBounds.found) {
        targetCtx.strokeStyle = "#22D3EE";
        targetCtx.lineWidth = 2;
        targetCtx.setLineDash([8, 6]);
        targetCtx.beginPath();
        targetCtx.moveTo(0, latestBounds.headTopY * targetHeight);
        targetCtx.lineTo(targetWidth, latestBounds.headTopY * targetHeight);
        targetCtx.stroke();
        targetCtx.fillStyle = "#22D3EE";
        targetCtx.font = "bold 16px system-ui, sans-serif";
        targetCtx.fillText(
          `AI HEAD CROWN (${Math.round(latestBounds.headTopY * 100)}%) → TEXT @ ${latestBounds.recommendedPosY}%`,
          16,
          Math.max(24, latestBounds.headTopY * targetHeight - 10)
        );
      }
      targetCtx.restore();
      return { ok: true, bounds: latestBounds };
    }

    if (!latestBounds.found) {
      return { ok: false, bounds: latestBounds };
    }

    const depthShadowAmt = (settings.depthShadow ?? 62) / 100;
    const rimEnabled = Boolean(settings.rimLightEnabled);
    const rimAmt = (settings.rimLightIntensity ?? 45) / 100;
    const rimColor = settings.rimLightColor || "#06B6D4";

    if (!cutoutCanvas) cutoutCanvas = document.createElement("canvas");
    if (cutoutCanvas.width !== targetWidth || cutoutCanvas.height !== targetHeight) {
      cutoutCanvas.width = targetWidth;
      cutoutCanvas.height = targetHeight;
    }
    const cCtx = cutoutCanvas.getContext("2d")!;
    cCtx.clearRect(0, 0, targetWidth, targetHeight);
    cCtx.drawImage(sourceCanvas, 0, 0, targetWidth, targetHeight);
    cCtx.save();
    cCtx.globalCompositeOperation = "destination-in";
    cCtx.drawImage(maskBlurCanvas, 0, 0, targetWidth, targetHeight);
    cCtx.restore();

    // Subtle rim light halo separating speaker from floating 3D title
    if (rimEnabled && rimAmt > 0.02) {
      if (!haloCanvas) haloCanvas = document.createElement("canvas");
      if (haloCanvas.width !== targetWidth || haloCanvas.height !== targetHeight) {
        haloCanvas.width = targetWidth;
        haloCanvas.height = targetHeight;
      }
      const hCtx = haloCanvas.getContext("2d")!;
      hCtx.clearRect(0, 0, targetWidth, targetHeight);
      hCtx.save();
      hCtx.drawImage(maskBlurCanvas, 0, 0, targetWidth, targetHeight);
      hCtx.globalCompositeOperation = "source-in";
      hCtx.fillStyle = hexToRgba(rimColor, Math.min(0.85, rimAmt * 0.8));
      hCtx.fillRect(0, 0, targetWidth, targetHeight);
      hCtx.restore();

      targetCtx.save();
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.filter = `blur(${Math.round(6 + rimAmt * 14)}px)`;
      targetCtx.drawImage(haloCanvas, 0, -2, targetWidth, targetHeight);
      targetCtx.restore();
    }

    // Photorealistic depth-separation shadow cast from foreground speaker onto 3D captions behind
    if (depthShadowAmt > 0.02) {
      targetCtx.save();
      targetCtx.shadowColor = `rgba(0,0,0,${(0.75 * depthShadowAmt).toFixed(2)})`;
      targetCtx.shadowBlur = Math.round(12 + depthShadowAmt * 28);
      targetCtx.shadowOffsetX = 0;
      targetCtx.shadowOffsetY = Math.round(3 + depthShadowAmt * 9);
      targetCtx.drawImage(cutoutCanvas, 0, 0, targetWidth, targetHeight);
      targetCtx.restore();
    } else {
      targetCtx.drawImage(cutoutCanvas, 0, 0, targetWidth, targetHeight);
    }

    return { ok: true, bounds: latestBounds };
  } catch {
    return { ok: false, bounds: latestBounds };
  }
}
