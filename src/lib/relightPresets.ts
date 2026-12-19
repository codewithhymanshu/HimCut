import type { RelightSettings } from "@/types/studio";

export interface RelightPreset {
  id: string;
  label: string;
  description: string;
  settings: Omit<RelightSettings, "presetId">;
}

export const RELIGHT_PRESETS: RelightPreset[] = [
  {
    id: "none",
    label: "Natural",
    description: "Original unmodified footage",
    settings: { exposure: 0, contrast: 100, saturation: 100, warmth: 0, vignette: 0 },
  },
  {
    id: "clean-studio",
    label: "Clean Studio",
    description: "Crisp neutral lift with subtle clarity",
    settings: { exposure: 10, contrast: 112, saturation: 106, warmth: -3, vignette: 18 },
  },
  {
    id: "warm-podcast",
    label: "Warm Podcast",
    description: "Golden key-light feel for talking heads",
    settings: { exposure: 6, contrast: 108, saturation: 114, warmth: 18, vignette: 26 },
  },
  {
    id: "moody-contrast",
    label: "Moody Contrast",
    description: "Deep shadows with cinematic edge falloff",
    settings: { exposure: -6, contrast: 132, saturation: 88, warmth: -8, vignette: 48 },
  },
  {
    id: "vibrant-reel",
    label: "Vibrant Reel",
    description: "High-pop social color grade for Reels",
    settings: { exposure: 12, contrast: 118, saturation: 134, warmth: 6, vignette: 15 },
  },
];

export function buildCanvasFilter(relight: RelightSettings): string {
  const brightness = Math.max(0.4, Math.min(1.8, 1 + relight.exposure / 100));
  const contrast = Math.max(0.4, Math.min(2.2, relight.contrast / 100));
  const saturate = Math.max(0, Math.min(2.5, relight.saturation / 100));
  const sepia = relight.warmth > 0 ? Math.min(0.45, (relight.warmth / 50) * 0.28) : 0;
  const hueRotate = relight.warmth < 0 ? (relight.warmth / 50) * 14 : 0;

  return `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)}) sepia(${sepia.toFixed(3)}) hue-rotate(${hueRotate.toFixed(1)}deg)`;
}

export function drawRelightOverlays(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  relight: RelightSettings
) {
  // Subtle key-light glow on positive exposure
  if (relight.exposure > 12) {
    const alpha = Math.min(0.22, ((relight.exposure - 12) / 38) * 0.18);
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.34,
      width * 0.05,
      width * 0.5,
      height * 0.34,
      Math.max(width, height) * 0.65
    );
    grad.addColorStop(0, `rgba(255, 250, 240, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, "rgba(255, 250, 240, 0)");
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Cool tint on negative warmth
  if (relight.warmth < -10) {
    const alpha = Math.min(0.14, (Math.abs(relight.warmth + 10) / 40) * 0.12);
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Cinematic vignette
  if (relight.vignette > 0) {
    const strength = Math.min(0.88, (relight.vignette / 100) * 0.78);
    const innerR = Math.min(width, height) * 0.32;
    const outerR = Math.max(width, height) * 0.75;
    const vGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      innerR,
      width * 0.5,
      height * 0.48,
      outerR
    );
    vGrad.addColorStop(0, "rgba(0,0,0,0)");
    vGrad.addColorStop(1, `rgba(5,5,10,${strength.toFixed(3)})`);
    ctx.save();
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
