import { hexToRgba } from "@/lib/utils";

export function springPopScale(elapsedSec: number, duration = 0.28): number {
  const t = Math.max(0, Math.min(1, elapsedSec / Math.max(0.05, duration)));
  if (t >= 1) return 1;
  // Bouncy 0.4 -> 1.1 -> 1.0 feel
  if (t < 0.65) {
    const k = t / 0.65;
    return 0.4 + 0.7 * (1 - Math.pow(1 - k, 3));
  }
  const k = (t - 0.65) / 0.35;
  return 1.1 - 0.1 * (k * k);
}

function parseRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }
  return [49, 46, 129];
}

function mixRgb(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseRgb(a);
  const [r2, g2, b2] = parseRgb(b);
  return `rgb(${Math.round(r1 + (r2 - r1) * k)}, ${Math.round(
    g1 + (g2 - g1) * k
  )}, ${Math.round(b1 + (b2 - b1) * k)})`;
}

/**
 * Thick multi-layer 3D extruded block text with shaded depth wall & ambient occlusion shadow.
 */
export function drawExtruded3DText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: {
    font: string;
    faceColor: string;
    extrudeColor: string;
    layers?: number;
    stepPx?: number;
    dirX?: number;
    dirY?: number;
    glowColor?: string;
    glowBlur?: number;
    strokeColor?: string;
    strokeWidth?: number;
    refUnit?: number;
  }
) {
  const refUnit = options.refUnit ?? 1;
  const layers = Math.max(1, Math.min(18, Math.round(options.layers ?? 8)));
  const step = (options.stepPx ?? 2.2) * refUnit;
  const dirX = options.dirX ?? 0.72;
  const dirY = options.dirY ?? 0.92;

  ctx.save();
  ctx.font = options.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Ambient occlusion drop shadow behind extrusion
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.68)";
  ctx.shadowBlur = 28 * refUnit;
  ctx.shadowOffsetX = layers * step * dirX * 0.45;
  ctx.shadowOffsetY = layers * step * dirY * 0.8 + 8 * refUnit;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillText(text, x + layers * step * dirX, y + layers * step * dirY);
  ctx.restore();

  // Extrusion side-wall slices from farthest back to front
  for (let d = layers; d >= 1; d--) {
    const t = d / layers;
    const shrink = 1 - t * 0.025;
    ctx.save();
    ctx.translate(x + d * step * dirX, y + d * step * dirY);
    ctx.scale(shrink, shrink);
    ctx.fillStyle = mixRgb(options.extrudeColor, "#05050A", t * 0.62);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // Front face glow
  if (options.glowColor && (options.glowBlur ?? 0) > 0) {
    ctx.save();
    ctx.shadowColor = options.glowColor;
    ctx.shadowBlur = (options.glowBlur ?? 24) * refUnit;
    ctx.fillStyle = options.faceColor;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  if (options.strokeColor && (options.strokeWidth ?? 0) > 0) {
    ctx.lineJoin = "round";
    ctx.strokeStyle = options.strokeColor;
    ctx.lineWidth = (options.strokeWidth ?? 2) * refUnit;
    ctx.strokeText(text, x, y);
  }

  ctx.fillStyle = options.faceColor;
  ctx.fillText(text, x, y);

  // Subtle top bevel highlight rim
  ctx.save();
  ctx.lineWidth = Math.max(1, 1.8 * refUnit);
  ctx.strokeStyle = "rgba(255,255,255,0.48)";
  ctx.strokeText(text, x, y);
  ctx.restore();

  ctx.restore();
}

/**
 * Projects 3D extruded block text onto an angled perspective wall (skewY ±12deg).
 */
export function drawPerspectiveText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: {
    font: string;
    faceColor: string;
    extrudeColor: string;
    layers?: number;
    skewYDeg?: number;
    scaleX?: number;
    glowColor?: string;
    refUnit?: number;
  }
) {
  const refUnit = options.refUnit ?? 1;
  const skewRad = ((options.skewYDeg ?? -12) * Math.PI) / 180;
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(options.scaleX ?? 0.96, Math.tan(skewRad), 0, 1.04, 0, 0);
  drawExtruded3DText(ctx, text, 0, 0, {
    font: options.font,
    faceColor: options.faceColor,
    extrudeColor: options.extrudeColor,
    layers: options.layers ?? 8,
    stepPx: 2.6,
    dirX: skewRad < 0 ? 0.8 : -0.8,
    dirY: 0.72,
    glowColor: options.glowColor,
    glowBlur: 22,
    refUnit,
  });
  ctx.restore();
}

/**
 * Character-by-character kerning-accurate curved arc text — GUARANTEED upright (never upside down!).
 * Used for `face_wrap_curved_arc` wrapping smoothly around lower-right face/collar.
 */
export function drawCurvedArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  radius: number,
  options: {
    font: string;
    color: string;
    glowColor?: string;
    centerAngleRad?: number;
    letterSpacingPx?: number;
    visibleRatio?: number; // 0..1 progressive word reveal
    refUnit?: number;
  }
) {
  const refUnit = options.refUnit ?? 1;
  const chars = Array.from(text);
  if (!chars.length) return;

  ctx.save();
  ctx.font = options.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const extraGap = (options.letterSpacingPx ?? 2) * refUnit;
  const widths = chars.map((ch) => Math.max(4 * refUnit, ctx.measureText(ch).width + extraGap));
  const totalLen = widths.reduce((a, b) => a + b, 0);
  const totalAngle = totalLen / Math.max(40, radius);

  // Place along lower bowl of circle (around PI/2) so text always reads left-to-right upright!
  const midAngle = options.centerAngleRad ?? Math.PI * 0.38;
  const norm = ((midAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const isLowerArc = norm > 0.05 && norm < Math.PI - 0.05;

  const visibleCount = Math.max(
    1,
    Math.ceil(chars.length * Math.max(0.05, Math.min(1, options.visibleRatio ?? 1)))
  );

  // Direction: along bottom bowl go right-to-left angle decreasing (left->right on screen upright!)
  let arcCursor = -totalAngle / 2;

  for (let i = 0; i < visibleCount; i++) {
    const ch = chars[i];
    const halfCharAngle = (widths[i] / 2) / Math.max(40, radius);
    const localOffset = arcCursor + halfCharAngle;
    const angle = isLowerArc ? midAngle - localOffset : midAngle + localOffset;

    const px = centerX + Math.cos(angle) * radius;
    const py = centerY + Math.sin(angle) * radius;

    ctx.save();
    ctx.translate(px, py);
    // Upright tangent rotation!
    ctx.rotate(isLowerArc ? angle - Math.PI / 2 : angle + Math.PI / 2);

    ctx.shadowColor = options.glowColor ?? "rgba(0,0,0,0.85)";
    ctx.shadowBlur = options.glowColor ? 18 * refUnit : 12 * refUnit;
    ctx.shadowOffsetY = options.glowColor ? 0 : 4 * refUnit;
    ctx.fillStyle = options.color;
    ctx.fillText(ch, 0, 0);
    ctx.restore();

    arcCursor += halfCharAngle * 2;
  }

  ctx.restore();
}

/**
 * Splits an elliptical orbiting 3D text ring into:
 * - `layer: "back"`  -> rendered on Layer A (behind speaker head, dimmed, 0.88x scale, soft halo)
 * - `layer: "front"` -> rendered on Layer B (in front of speaker, razor sharp, Sky Cyan active highlight)
 */
export function draw3DOrbitRibbon(
  ctx: CanvasRenderingContext2D,
  words: Array<{ text: string; isActive: boolean }>,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  phaseRad: number,
  layer: "back" | "front",
  options: {
    font: string;
    frontColor: string;
    backColor: string;
    activeColor: string;
    refUnit?: number;
  }
) {
  if (!words.length) return;
  const refUnit = options.refUnit ?? 1;
  ctx.save();
  ctx.font = options.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Repeat phrase seamlessly around ring
  const ringText = words.map((w) => w.text.toUpperCase()).join("  •  ") + "  •  ";
  const chars = Array.from(ringText);
  const wordIndexOfChar: number[] = [];
  let charCursor = 0;
  words.forEach((w, idx) => {
    const len = w.text.length;
    for (let i = 0; i < len; i++) wordIndexOfChar[charCursor++] = idx;
    // separator "  •  "
    for (let i = 0; i < 5; i++) wordIndexOfChar[charCursor++] = -1;
  });

  const N = Math.max(1, chars.length);

  for (let i = 0; i < N; i++) {
    const angle = phaseRad + (i / N) * Math.PI * 2;
    const depth = Math.sin(angle); // -1 = far back (behind head), +1 = close front (in front!)
    const isBack = depth < 0;
    if ((layer === "back" && !isBack) || (layer === "front" && isBack)) {
      continue;
    }

    const px = centerX + Math.cos(angle) * radiusX;
    const py = centerY + Math.sin(angle) * radiusY;
    const depthScale = isBack ? 0.8 + (depth + 1) * 0.08 : 0.92 + depth * 0.14;
    const wordIdx = wordIndexOfChar[i] ?? -1;
    const isActive = wordIdx >= 0 && words[wordIdx]?.isActive;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(depthScale, depthScale);
    // Subtle perspective tangent tilt
    ctx.rotate(Math.sin(angle) * 0.06);

    if (isBack) {
      ctx.globalAlpha = 0.42 + (depth + 1) * 0.18;
      ctx.shadowColor = hexToRgba(options.activeColor, 0.45);
      ctx.shadowBlur = 14 * refUnit;
      ctx.fillStyle = isActive ? options.activeColor : options.backColor;
    } else {
      ctx.globalAlpha = 0.92 + depth * 0.08;
      ctx.shadowColor = isActive ? options.activeColor : "rgba(0,0,0,0.85)";
      ctx.shadowBlur = isActive ? 18 * refUnit : 12 * refUnit;
      ctx.fillStyle = isActive ? options.activeColor : options.frontColor;
    }

    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Diagonal tilted sticker pill with bouncy spring pop (0.4 -> 1.1 -> 1.0).
 */
export function drawTiltedStickerPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: {
    font: string;
    bgColor: string;
    textColor: string;
    angleDeg: number;
    scale?: number;
    padX?: number;
    padY?: number;
    radius?: number;
    glowColor?: string;
    refUnit?: number;
  }
) {
  const refUnit = options.refUnit ?? 1;
  const s = options.scale ?? 1;
  ctx.save();
  ctx.font = options.font;
  const tw = ctx.measureText(text).width;
  const fontMatch = options.font.match(/(\d+(?:\.\d+)?)px/);
  const fontSizePx = fontMatch ? parseFloat(fontMatch[1]) : 42 * refUnit;
  const padX = (options.padX ?? 26) * refUnit;
  const padY = (options.padY ?? 14) * refUnit;
  const pw = tw + padX * 2;
  const ph = fontSizePx + padY * 1.4;

  ctx.translate(x, y);
  ctx.rotate((options.angleDeg * Math.PI) / 180);
  ctx.scale(s, s);

  ctx.save();
  ctx.shadowColor = options.glowColor ? hexToRgba(options.glowColor, 0.52) : "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 22 * refUnit;
  ctx.shadowOffsetY = 8 * refUnit;
  ctx.fillStyle = options.bgColor;
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -ph / 2, pw, ph, (options.radius ?? 14) * refUnit);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = Math.max(1, 1.5 * refUnit);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = options.textColor;
  ctx.fillText(text, 0, 2 * refUnit);
  ctx.restore();
}

/**
 * 3–5 vertically stacked echo tunnel copies:
 * solid luminous center row + hollow stroke-only outline echoes above/below with wave motion.
 */
export function drawEchoStack(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  options: {
    font: string;
    solidColor: string;
    strokeColor: string;
    copies?: number; // 3 or 5
    spacingPx: number;
    timeSec: number;
    refUnit?: number;
  }
) {
  const refUnit = options.refUnit ?? 1;
  const count = Math.max(3, Math.min(5, options.copies ?? 5));
  const half = Math.floor(count / 2);

  ctx.save();
  ctx.font = options.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let offset = -half; offset <= half; offset++) {
    const absOff = Math.abs(offset);
    const waveX = Math.sin(options.timeSec * 3.2 + offset * 0.9) * (absOff * 6 * refUnit);
    const y = centerY + offset * options.spacingPx;

    ctx.save();
    if (offset === 0) {
      ctx.globalAlpha = 1;
      ctx.shadowColor = options.solidColor;
      ctx.shadowBlur = 26 * refUnit;
      ctx.fillStyle = options.solidColor;
      ctx.fillText(text, centerX + waveX, y);
    } else {
      ctx.globalAlpha = Math.max(0.18, 0.78 - absOff * 0.24);
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(1.8, 3.2 * refUnit);
      ctx.strokeStyle = options.strokeColor;
      ctx.strokeText(text, centerX + waveX, y);
    }
    ctx.restore();
  }

  ctx.restore();
}
