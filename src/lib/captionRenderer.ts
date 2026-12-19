import type { CaptionStyle, WordItem } from "@/types/studio";
import { hasDevanagari } from "@/lib/hinglishTransliterator";
import { hexToRgba } from "@/lib/utils";

export interface CaptionChunk {
  words: WordItem[];
  start: number;
  end: number;
  chunkIndex: number;
}

export interface AutoPlacementOverride {
  xPct?: number;
  yPct?: number;
  scaleMult?: number;
}

export function buildCaptionChunks(words: WordItem[], wordsPerLine: number): CaptionChunk[] {
  if (!words.length) return [];
  const size = Math.max(1, Math.min(6, Math.round(wordsPerLine)));
  const chunks: CaptionChunk[] = [];
  let buf: WordItem[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = buf[buf.length - 1];
    const gap = prev ? w.start - prev.end : 0;

    if (buf.length > 0 && (buf.length >= size || gap > 0.72)) {
      chunks.push({
        words: buf,
        start: buf[0].start,
        end: Math.max(buf[buf.length - 1].end, buf[0].start + 0.18),
        chunkIndex: chunks.length,
      });
      buf = [];
    }
    buf.push(w);
  }

  if (buf.length > 0) {
    chunks.push({
      words: buf,
      start: buf[0].start,
      end: Math.max(buf[buf.length - 1].end, buf[0].start + 0.18),
      chunkIndex: chunks.length,
    });
  }

  return chunks;
}

function formatWordCase(text: string, mode: CaptionStyle["textCase"]): string {
  if (hasDevanagari(text)) return text;
  if (mode === "upper") return text.toUpperCase();
  if (mode === "title") {
    return text.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return text;
}

function springEase(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped === 1) return 1;
  return 1 - Math.pow(2, -9 * clamped) * Math.cos(clamped * Math.PI * 2.1);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, rad));
  ctx.closePath();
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
  return [15, 23, 42];
}

function mixColor(hexA: string, hexB: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseRgb(hexA);
  const [r2, g2, b2] = parseRgb(hexB);
  return `rgb(${Math.round(r1 + (r2 - r1) * k)}, ${Math.round(
    g1 + (g2 - g1) * k
  )}, ${Math.round(b1 + (b2 - b1) * k)})`;
}

function shadeColor(hex: string, factor: number): string {
  const [r, g, b] = parseRgb(hex);
  return `rgb(${Math.round(Math.max(0, Math.min(255, r * factor)))}, ${Math.round(
    Math.max(0, Math.min(255, g * factor))
  )}, ${Math.round(Math.max(0, Math.min(255, b * factor)))})`;
}

function buildFont(
  text: string,
  family: string,
  weight: number,
  fontStyle: "normal" | "italic",
  sizePx: number
): string {
  const fam = hasDevanagari(text)
    ? `"Noto Sans Devanagari", "${family}", sans-serif`
    : `"${family}", "Manrope", "DM Sans", sans-serif`;
  return `${fontStyle} ${weight} ${Math.round(sizePx)}px ${fam}`;
}

export function getActiveChunkAndWord(
  chunks: CaptionChunk[],
  currentTime: number
): { chunk: CaptionChunk | null; activeWordIdx: number } {
  for (const chunk of chunks) {
    if (currentTime >= chunk.start - 0.04 && currentTime <= chunk.end + 0.14) {
      let activeIdx = 0;
      for (let i = 0; i < chunk.words.length; i++) {
        if (currentTime >= chunk.words[i].start - 0.03) {
          activeIdx = i;
        }
      }
      return { chunk, activeWordIdx: activeIdx };
    }
  }
  return { chunk: null, activeWordIdx: -1 };
}

/**
 * Picks which word in a chunk becomes the BIG focal HERO word for Capish-style
 * 2-tier / 3-tier editorial lockups ("two small lead words → HUGE center hero word!").
 */
function pickHeroIndex(words: WordItem[], strategy: CaptionStyle["heroWordStrategy"] = "last"): number {
  if (words.length <= 1) return 0;

  // Respect explicit user-emphasized word first if strategy is emphasized
  if (strategy === "emphasized") {
    const emphIdx = words.findIndex((w) => w.emphasized);
    if (emphIdx !== -1) return emphIdx;
  }

  if (strategy === "middle") {
    return Math.floor((words.length - 1) / 2);
  }

  if (strategy === "longest") {
    let bestIdx = words.length - 1;
    let bestLen = -1;
    words.forEach((w, i) => {
      const len = w.text.replace(/[^a-zA-Z0-9\u0900-\u097F]/g, "").length;
      if (len >= bestLen) {
        bestLen = len;
        bestIdx = i;
      }
    });
    return bestIdx;
  }

  // Default "last": e.g. "AAJ HUM" (small top) + "DEKHENGE" (HUGE hero!)
  // For 4+ words, put middle-end focal word so there's a crisp lead AND optional trail!
  if (words.length >= 4) {
    return words.length - 2;
  }
  return words.length - 1;
}

// Reusable offscreen buffer for true 3D perspective strip projection
let perspectiveBuf: HTMLCanvasElement | null = null;

function drawPerspectiveProjected(
  targetCtx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  srcW: number,
  srcH: number,
  rotateXDeg: number,
  rotateYDeg: number,
  perspectiveStrength: number
) {
  const rx = (rotateXDeg * Math.PI) / 180;
  const ry = (rotateYDeg * Math.PI) / 180;
  const pStrength = Math.max(0.15, Math.min(1.5, perspectiveStrength / 60));

  if (Math.abs(rotateXDeg) < 1 && Math.abs(rotateYDeg) < 1) {
    targetCtx.drawImage(sourceCanvas, -srcW / 2, -srcH / 2, srcW, srcH);
    return;
  }

  const useXAxis = Math.abs(rotateXDeg) >= Math.abs(rotateYDeg);
  const cosX = Math.max(0.45, Math.cos(rx));
  const cosY = Math.max(0.45, Math.cos(ry));
  const sinX = Math.sin(rx);
  const sinY = Math.sin(ry);

  if (useXAxis) {
    const slices = Math.min(96, Math.max(30, Math.round(srcH / 3)));
    const sliceH = srcH / slices;
    const totalH = srcH * cosX;
    for (let i = 0; i < slices; i++) {
      const norm = i / Math.max(1, slices - 1) - 0.5;
      const taper = 1 + norm * sinX * 0.56 * pStrength;
      const drawW = srcW * taper * cosY;
      const dy = norm * totalH;
      const dxShift = norm * sinY * srcH * 0.14;
      targetCtx.drawImage(
        sourceCanvas,
        0,
        i * sliceH,
        srcW,
        sliceH + 0.6,
        -drawW / 2 + dxShift,
        dy - (totalH / slices) * 0.58,
        drawW,
        (totalH / slices) * 1.18
      );
    }
  } else {
    const slices = Math.min(110, Math.max(32, Math.round(srcW / 3)));
    const sliceW = srcW / slices;
    const totalW = srcW * cosY;
    for (let i = 0; i < slices; i++) {
      const norm = i / Math.max(1, slices - 1) - 0.5;
      const taper = 1 + norm * sinY * 0.56 * pStrength;
      const drawH = srcH * taper * cosX;
      const dx = norm * totalW;
      const dyShift = norm * sinX * srcW * 0.08;
      targetCtx.drawImage(
        sourceCanvas,
        i * sliceW,
        0,
        sliceW + 0.6,
        srcH,
        dx - (totalW / slices) * 0.58,
        -drawH / 2 + dyShift,
        (totalW / slices) * 1.18,
        drawH
      );
    }
  }
}

/**
 * Shared premium styled word painter used by inline, hero-stack, hero-split, & behind-head-stack!
 */
function paintStyledWord(
  target: CanvasRenderingContext2D,
  text: string,
  fullToken: string,
  x: number,
  y: number,
  measuredW: number,
  fontPx: number,
  isHero: boolean,
  isActive: boolean,
  isPast: boolean,
  word: WordItem,
  style: CaptionStyle,
  refUnit: number,
  currentTime: number,
  extDirX: number,
  extDirY: number,
  ambientStrength: number
) {
  const apply3D = isHero || style.layoutMode === "inline" || style.layoutMode === "behind-head-stack";
  const effectiveExtrude = apply3D
    ? isHero
      ? Math.max(style.extrudeDepth, 0)
      : style.extrudeDepth
    : Math.min(style.extrudeDepth, 2);

  // PASS 1: Volumetric 3D Extrusion + Directional Ambient Occlusion Shadow
  if (effectiveExtrude > 0) {
    const depthSteps = Math.max(2, Math.round(effectiveExtrude * 1.65));
    const stepSize = (isHero ? 1.1 : 0.85) * refUnit * Math.min(1.4, style.scale);
    const maxOffX = depthSteps * stepSize * extDirX;
    const maxOffY = depthSteps * stepSize * extDirY;

    if (ambientStrength > 0.05) {
      target.save();
      target.shadowColor = `rgba(0,0,0,${(0.78 * ambientStrength).toFixed(2)})`;
      target.shadowBlur = (26 + effectiveExtrude * 2) * refUnit;
      target.shadowOffsetX = maxOffX * 0.45;
      target.shadowOffsetY = maxOffY * 0.72 + 10 * refUnit;
      target.fillStyle = "rgba(0,0,0,0.4)";
      target.fillText(text, x + maxOffX, y + maxOffY);
      target.restore();
    }

    const baseExt = style.extrudeColor.startsWith("#") ? style.extrudeColor : "#0F172A";
    const backColor = shadeColor(baseExt, 0.28);
    const frontExt = isActive || isHero
      ? mixColor(baseExt, style.activeColor.startsWith("#") ? style.activeColor : baseExt, 0.34)
      : mixColor(baseExt, "#FFFFFF", 0.08);

    for (let d = depthSteps; d >= 1; d--) {
      const t = d / depthSteps;
      const shrink = 1 - t * 0.032;
      const ox = d * stepSize * extDirX;
      const oy = d * stepSize * extDirY;
      target.save();
      target.translate(x + ox, y + oy);
      target.scale(shrink, shrink);
      target.fillStyle = mixColor(
        baseExt,
        t > 0.5 ? backColor : frontExt,
        t > 0.5 ? (t - 0.5) * 1.7 : (0.5 - t) * 1.3
      );
      target.fillText(text, 0, 0);
      target.restore();
    }
  } else if (style.shadowBlur > 0 || !isHero) {
    // Clean editorial shadow for subtle lead words
    target.save();
    target.shadowColor = isHero ? style.shadowColor : "rgba(0,0,0,0.82)";
    target.shadowBlur = (isHero ? style.shadowBlur : 16) * refUnit;
    target.shadowOffsetX = 0;
    target.shadowOffsetY = (isHero ? style.shadowOffsetY : 5) * refUnit;
    target.fillStyle = "rgba(0,0,0,0.01)";
    target.fillText(text, x, y);
    target.restore();
  }

  // PASS 2: Chromatic RGB Glitch Split
  if (style.glitchEffect && (isActive || isHero)) {
    const jitter = Math.sin(currentTime * 38) * 5 * refUnit;
    target.save();
    target.globalCompositeOperation = "screen";
    target.globalAlpha = 0.8;
    target.fillStyle = "#06B6D4";
    target.fillText(text, x - jitter - 2.4 * refUnit, y - 1.2 * refUnit);
    target.fillStyle = "#F43F5E";
    target.fillText(text, x + jitter + 2.4 * refUnit, y + 1.2 * refUnit);
    target.restore();
  }

  // PASS 3: Dual-Layer Cinema Neon Glow
  if (style.glowIntensity > 0 && (isActive || isHero)) {
    const gColor = word.highlightColor || style.glowColor;
    target.save();
    target.shadowColor = gColor;
    target.shadowBlur = style.glowIntensity * refUnit * (isHero ? 2.4 : 1.9);
    target.fillStyle = hexToRgba(gColor, isHero ? 0.5 : 0.38);
    target.fillText(text, x, y);
    target.shadowBlur = style.glowIntensity * refUnit * 0.72;
    target.fillStyle = gColor;
    target.fillText(text, x, y);
    target.restore();
  }

  // PASS 4: Outlines (Clean sticker double outline / hollow wireframe X-Ray)
  if (isHero || style.layoutMode === "inline") {
    if (style.doubleOutline) {
      target.save();
      target.lineJoin = "round";
      target.miterLimit = 2;
      target.strokeStyle = "#FFFFFF";
      target.lineWidth = Math.max(4 * refUnit, (style.strokeWidth + 6) * refUnit * 2);
      target.strokeText(text, x, y);
      target.restore();
    }
    if (style.strokeWidth > 0 || (style.outlineOnlyInactive && !isActive && !isHero)) {
      target.lineJoin = "round";
      target.miterLimit = 2;
      target.strokeStyle =
        style.outlineOnlyInactive && !isActive && !isHero
          ? style.strokeColor || "#FFFFFF"
          : style.strokeColor;
      target.lineWidth =
        (style.outlineOnlyInactive && !isActive && !isHero
          ? Math.max(3, style.strokeWidth)
          : style.strokeWidth) *
        refUnit *
        2;
      target.strokeText(text, x, y);
    }
  }

  target.shadowColor = "transparent";
  target.shadowBlur = 0;
  target.shadowOffsetX = 0;
  target.shadowOffsetY = 0;

  // PASS 5: Crisp Front Face Fill
  const shouldHollow = Boolean(style.outlineOnlyInactive && !isActive && !isHero);
  if (!shouldHollow) {
    if (isHero || isActive || (style.animationMode === "karaoke" && isPast)) {
      if (word.highlightColor) {
        target.fillStyle = word.highlightColor;
      } else if (style.chromeReflection) {
        const refl = target.createLinearGradient(0, y - fontPx * 0.56, 0, y + fontPx * 0.56);
        const gA = style.gradientStart || "#FFF7D6";
        const gB = style.gradientEnd || "#D97706";
        refl.addColorStop(0, "#FFFFFF");
        refl.addColorStop(0.28, gA);
        refl.addColorStop(0.49, mixColor(gB, "#07070B", 0.52));
        refl.addColorStop(0.56, "#FFFFFF");
        refl.addColorStop(0.84, gB);
        refl.addColorStop(1, gA);
        target.fillStyle = refl;
      } else if (style.gradientActive && (isHero || isActive)) {
        const grad = target.createLinearGradient(x, y - fontPx * 0.52, x + measuredW, y + fontPx * 0.52);
        grad.addColorStop(0, style.gradientStart);
        grad.addColorStop(0.52, mixColor(style.gradientStart, style.gradientEnd, 0.5));
        grad.addColorStop(1, style.gradientEnd);
        target.fillStyle = grad;
      } else if (style.metallicSheen) {
        const metal = target.createLinearGradient(0, y - fontPx * 0.52, 0, y + fontPx * 0.52);
        const base = style.activeColor.startsWith("#") ? style.activeColor : "#FFFFFF";
        metal.addColorStop(0, mixColor(base, "#FFFFFF", 0.55));
        metal.addColorStop(0.45, base);
        metal.addColorStop(0.52, shadeColor(base, 0.72));
        metal.addColorStop(1, mixColor(base, "#FFFFFF", 0.35));
        target.fillStyle = metal;
      } else {
        target.fillStyle = style.activeColor;
      }
    } else if (word.highlightColor) {
      target.fillStyle = word.highlightColor;
    } else {
      target.fillStyle = style.inactiveColor;
    }

    target.fillText(fullToken, x, y);
  }

  // PASS 6: Specular Top-Left Bevel Rim
  if (style.bevelHighlight && effectiveExtrude > 0 && (isHero || isActive)) {
    target.save();
    const bev = target.createLinearGradient(x, y - fontPx * 0.52, x, y + fontPx * 0.52);
    bev.addColorStop(0, "rgba(255,255,255,0.92)");
    bev.addColorStop(0.4, "rgba(255,255,255,0.18)");
    bev.addColorStop(1, "rgba(0,0,0,0.32)");
    target.strokeStyle = bev;
    target.lineWidth = Math.max(1, 2.2 * refUnit);
    target.strokeText(text, x, y);
    target.restore();
  }

  // PASS 7: Specular Animated Light Sweep
  if (style.scanSweep && (isHero || isActive)) {
    const sweepPos =
      ((currentTime * 1.1) % 1.45) * (measuredW + fontPx * 1.8) - fontPx * 0.9;
    const sweep = target.createLinearGradient(
      x + sweepPos - 52 * refUnit,
      y - fontPx * 0.3,
      x + sweepPos + 52 * refUnit,
      y + fontPx * 0.3
    );
    sweep.addColorStop(0, "rgba(255,255,255,0)");
    sweep.addColorStop(0.5, "rgba(255,255,255,0.86)");
    sweep.addColorStop(1, "rgba(255,255,255,0)");
    target.save();
    target.globalCompositeOperation = "source-atop";
    target.fillStyle = sweep;
    target.fillRect(x - 10, y - fontPx, measuredW + 20, fontPx * 2);
    target.restore();
  }
}

/**
 * Renders animated Capish-style 2-tier / 3-tier Hero-Word lockups AND inline kinetic captions.
 * Deterministic purely from `currentTime` for pixel-identical live preview & 4K 60fps MP4 export.
 */
export function renderCaptionsOnCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  words: WordItem[],
  style: CaptionStyle,
  currentTime: number,
  autoPos?: AutoPlacementOverride
) {
  if (!words.length) return;
  const chunks = buildCaptionChunks(words, style.wordsPerLine);
  const { chunk, activeWordIdx } = getActiveChunkAndWord(chunks, currentTime);
  if (!chunk) return;

  const refUnit = Math.min(canvasWidth, canvasHeight) / 1080;
  const scaleMult = autoPos?.scaleMult ?? 1;
  const baseFontPx = Math.max(20, style.fontSize * refUnit * style.scale * scaleMult);

  const anchorX = ((autoPos?.xPct ?? style.positionX) / 100) * canvasWidth;
  const anchorY = ((autoPos?.yPct ?? style.positionY) / 100) * canvasHeight;

  const chunkElapsed = Math.max(0, currentTime - chunk.start);
  const chunkEnter = Math.min(1, chunkElapsed / 0.24);
  const layoutMode = style.layoutMode ?? "inline";
  const maxRowWidth = canvasWidth * 0.88;

  const extDirX = 0.65 - Math.sin((style.rotateY * Math.PI) / 180) * 0.45;
  const extDirY = 0.92 - Math.sin((style.rotateX * Math.PI) / 180) * 0.35;
  const ambientStrength = (style.ambientShadow ?? 65) / 100;

  // =========================================================================
  // HERO-STACK / HERO-SPLIT / BEHIND-HEAD-STACK ENGINE (Capish signature look!)
  // Small clean lead words on TOP → HUGE stylish focal HERO word centered → optional trail!
  // =========================================================================
  if (layoutMode === "hero-stack" || layoutMode === "hero-split" || layoutMode === "behind-head-stack") {
    const visibleAll = chunk.words;
    const heroIdx = pickHeroIndex(visibleAll, style.heroWordStrategy ?? "last");
    const leadWords = visibleAll.slice(0, heroIdx);
    const heroWord = visibleAll[heroIdx];
    const trailWords = visibleAll.slice(heroIdx + 1);

    const heroMult = style.heroScale ?? (layoutMode === "behind-head-stack" ? 1.55 : 2.15);
    const supportMult = style.supportScale ?? 0.46;

    const heroFontFam =
      style.mixedSerifAccent && style.secondaryFontFamily
        ? style.secondaryFontFamily
        : style.fontFamily;
    const heroFontStyle =
      style.mixedSerifAccent && style.secondaryFontFamily
        ? style.secondaryFontStyle ?? "italic"
        : style.fontStyle;
    const heroWeight =
      /script|vibes|brush|yellowtail|pinyon|satisfy/i.test(heroFontFam)
        ? 400
        : style.fontWeight;

    const leadFontFam = style.mixedSerifAccent ? style.fontFamily : "Plus Jakarta Sans";
    const leadWeight = 700;

    // Responsive fit so a giant hero word NEVER clips off screen edges!
    const heroText = formatWordCase(heroWord.text, style.textCase === "upper" && /script|vibes|brush|pinyon|yellowtail|satisfy|kaushan/i.test(heroFontFam) ? "title" : style.textCase);
    const heroEmoji = heroWord.emoji ? ` ${heroWord.emoji}` : "";
    let heroFontPx = Math.min(baseFontPx * heroMult, canvasHeight * 0.24);
    ctx.font = buildFont(heroText, heroFontFam, heroWeight, heroFontStyle, heroFontPx);
    let heroWidth = ctx.measureText(heroText + heroEmoji).width;
    if (heroWidth > maxRowWidth) {
      const shrinkRatio = maxRowWidth / Math.max(1, heroWidth);
      heroFontPx = Math.max(30, heroFontPx * shrinkRatio);
      ctx.font = buildFont(heroText, heroFontFam, heroWeight, heroFontStyle, heroFontPx);
      heroWidth = ctx.measureText(heroText + heroEmoji).width;
    }

    const supportFontPx = Math.max(18, Math.min(heroFontPx * (supportMult / Math.max(1, heroMult * 0.46)), baseFontPx * 0.72));
    const leadTextStr = leadWords.map((w) => formatWordCase(w.text, "upper")).join(" ");
    const trailTextStr = trailWords.map((w) => formatWordCase(w.text, "title")).join(" ");

    const gapPx = heroFontPx * (style.heroGap ?? 0.62);
    const hasLead = leadWords.length > 0;
    const hasTrail = trailWords.length > 0;

    // Total vertical lockup height
    const topY = hasLead ? -gapPx : 0;
    const heroY = 0;
    const botY = hasTrail ? gapPx * 1.05 : 0;
    const totalH =
      (hasLead ? gapPx : 0) +
      heroFontPx * 1.15 +
      (hasTrail ? gapPx * 1.05 : 0);

    // Measure lead/trail widths for offscreen buffer
    ctx.font = buildFont(leadTextStr || "A", leadFontFam, leadWeight, "normal", supportFontPx);
    const leadW = hasLead ? ctx.measureText(leadTextStr).width + leadWords.length * 10 * refUnit : 0;
    ctx.font = buildFont(trailTextStr || "A", leadFontFam, 600, "italic", supportFontPx * 0.95);
    const trailW = hasTrail ? ctx.measureText(trailTextStr).width : 0;

    const maxW = Math.max(heroWidth, leadW, trailW, 120);
    const margin = Math.ceil(
      Math.max(90, heroFontPx * 0.65 + (style.glowIntensity + style.extrudeDepth * 3) * refUnit)
    );
    const bufW = Math.min(2600, Math.ceil(maxW + margin * 2));
    const bufH = Math.min(1800, Math.ceil(totalH + margin * 2));

    const hasPerspective =
      (Math.abs(style.rotateX) >= 1 || Math.abs(style.rotateY) >= 1) &&
      (style.perspectiveDepth ?? 72) > 0;

    let target: CanvasRenderingContext2D = ctx;
    if (hasPerspective && typeof document !== "undefined") {
      if (!perspectiveBuf) perspectiveBuf = document.createElement("canvas");
      if (perspectiveBuf.width !== bufW || perspectiveBuf.height !== bufH) {
        perspectiveBuf.width = bufW;
        perspectiveBuf.height = bufH;
      }
      target = perspectiveBuf.getContext("2d")!;
      target.clearRect(0, 0, bufW, bufH);
      target.save();
      target.translate(bufW / 2, bufH / 2);
    } else {
      ctx.save();
    }

    let chunkOffsetY = 0;
    let chunkAlpha = 1;
    let chunkScale = 1;
    if (style.animationMode === "fade-slide") {
      const e = 1 - Math.pow(1 - chunkEnter, 3);
      chunkOffsetY = (1 - e) * 28 * refUnit;
      chunkAlpha = Math.max(0.18, e);
    } else if (style.animationMode === "spring-pop" || style.animationMode === "bounce") {
      chunkScale = 0.9 + 0.1 * springEase(chunkEnter);
    }

    if (!hasPerspective) {
      ctx.translate(anchorX, anchorY + chunkOffsetY);
      ctx.globalAlpha = chunkAlpha;
      const skewRad = (style.skewX * Math.PI) / 180;
      ctx.transform(chunkScale, 0, Math.tan(skewRad), chunkScale, 0, 0);
    }

    // Center lockup cleanly
    const centerShift = (hasLead && !hasTrail ? gapPx * 0.28 : !hasLead && hasTrail ? -gapPx * 0.28 : 0);

    target.textBaseline = "middle";
    target.textAlign = "center";

    // Optional soft dark radial backdrop behind text (ensures crisp readability on busy backgrounds!)
    if (style.backgroundPill) {
      target.save();
      const padX = style.pillPaddingX * refUnit;
      const padY = style.pillPaddingY * refUnit;
      const pillW = maxW + padX * 2.2;
      const pillH = totalH + padY * 1.4;
      target.fillStyle = hexToRgba(style.pillColor, style.pillOpacity);
      target.shadowColor = "rgba(0,0,0,0.5)";
      target.shadowBlur = 28 * refUnit;
      drawRoundedRect(target, -pillW / 2, -pillH / 2 + centerShift, pillW, pillH, style.pillRadius * refUnit);
      target.fill();
      target.strokeStyle = "rgba(255,255,255,0.14)";
      target.lineWidth = Math.max(1, 1.5 * refUnit);
      target.stroke();
      target.restore();
    }

    // 1. Small clean LEAD words on top (progressive reveal as spoken!)
    if (hasLead) {
      const leadSpace = supportFontPx * 0.36;
      const leadFontStr = buildFont(leadTextStr, leadFontFam, leadWeight, "normal", supportFontPx);
      target.font = leadFontStr;
      if ("letterSpacing" in target) {
        (target as unknown as { letterSpacing: string }).letterSpacing = `${Math.max(2, style.letterSpacing) * refUnit}px`;
      }
      const widths = leadWords.map((w) => target.measureText(formatWordCase(w.text, "upper")).width);
      const totalLeadW = widths.reduce((a, b) => a + b, 0) + leadSpace * Math.max(0, leadWords.length - 1);
      let cx = -totalLeadW / 2;

      target.textAlign = "left";
      leadWords.forEach((w, idx) => {
        const isActive = idx === activeWordIdx;
        const isSpoken = idx <= activeWordIdx;
        const txt = formatWordCase(w.text, "upper");
        const wW = widths[idx];
        const pop = isActive ? 1.06 : 1;
        const wordY = topY + centerShift + (isSpoken ? 0 : 8 * refUnit);

        target.save();
        target.translate(cx + wW / 2, wordY);
        target.scale(pop, pop);
        target.globalAlpha = isSpoken ? 1 : 0.42;
        target.shadowColor = "rgba(0,0,0,0.85)";
        target.shadowBlur = 14 * refUnit;
        target.shadowOffsetY = 4 * refUnit;
        target.fillStyle = isActive ? style.inactiveColor || "#FFFFFF" : "rgba(248,250,252,0.86)";
        target.fillText(txt, -wW / 2, 0);
        target.restore();

        cx += wW + leadSpace;
      });
    }

    // 2. MASSIVE HERO FOCAL WORD right in the middle!
    const heroActive = activeWordIdx >= heroIdx;
    const heroElapsed = Math.max(0, currentTime - heroWord.start);
    const heroPop = heroActive
      ? 1 + 0.1 * springEase(Math.min(1, heroElapsed / 0.24))
      : 0.94;
    const heroAlpha = heroActive ? 1 : layoutMode === "behind-head-stack" ? 0.9 : 0.72;

    target.save();
    target.translate(0, heroY + centerShift);
    target.scale(heroPop, heroPop);
    target.globalAlpha = heroAlpha;
    target.font = buildFont(heroText, heroFontFam, heroWeight, heroFontStyle, heroFontPx);
    target.textAlign = "center";
    if ("letterSpacing" in target) {
      (target as unknown as { letterSpacing: string }).letterSpacing = `${
        (/script|vibes|brush|pinyon|yellowtail|satisfy/i.test(heroFontFam) ? 0 : Math.max(1, style.letterSpacing * 0.6)) * refUnit
      }px`;
    }

    if (style.activeWordPill && heroActive) {
      const pW = heroWidth + 38 * refUnit;
      const pH = heroFontPx * 1.12;
      target.save();
      target.fillStyle = heroWord.highlightColor || style.activeWordPillColor;
      target.shadowColor = hexToRgba(heroWord.highlightColor || style.activeWordPillColor, 0.55);
      target.shadowBlur = 24 * refUnit;
      drawRoundedRect(target, -pW / 2, -pH / 2, pW, pH, Math.min(style.pillRadius, 24) * refUnit);
      target.fill();
      target.restore();
    }

    paintStyledWord(
      target,
      heroText,
      heroText + heroEmoji,
      0,
      0,
      heroWidth,
      heroFontPx,
      true,
      heroActive,
      heroActive,
      heroWord,
      style,
      refUnit,
      currentTime,
      extDirX,
      extDirY,
      ambientStrength
    );
    target.restore();

    // 3. Optional crisp trailing word(s) neatly below hero baseline
    if (hasTrail) {
      const trailActive = activeWordIdx > heroIdx;
      target.save();
      target.translate(0, botY + centerShift);
      target.globalAlpha = trailActive ? 0.96 : 0.58;
      target.font = buildFont(trailTextStr, leadFontFam, 600, "italic", supportFontPx * 0.96);
      target.textAlign = "center";
      target.shadowColor = "rgba(0,0,0,0.85)";
      target.shadowBlur = 12 * refUnit;
      target.shadowOffsetY = 4 * refUnit;
      target.fillStyle = trailActive ? style.inactiveColor : "rgba(241,245,249,0.78)";
      target.fillText(trailTextStr, 0, 0);
      target.restore();
    }

    if (hasPerspective && perspectiveBuf) {
      target.restore();
      ctx.save();
      ctx.translate(anchorX, anchorY + chunkOffsetY);
      ctx.globalAlpha = chunkAlpha;
      const skewRad = (style.skewX * Math.PI) / 180;
      ctx.transform(chunkScale, 0, Math.tan(skewRad), chunkScale, 0, 0);
      drawPerspectiveProjected(
        ctx,
        perspectiveBuf,
        bufW,
        bufH,
        style.rotateX,
        style.rotateY,
        style.perspectiveDepth ?? 72
      );
      ctx.restore();
    } else {
      ctx.restore();
    }
    return;
  }

  // =========================================================================
  // CLASSIC INLINE KINETIC ENGINE (Karaoke Pop, Pills, Comic Sticker, Pixel)
  // =========================================================================
  const visibleWords =
    style.animationMode === "typewriter"
      ? chunk.words.slice(0, Math.max(1, activeWordIdx + 1))
      : chunk.words;
  const letterSpacing = style.letterSpacing * refUnit * style.scale;

  interface MeasuredWord {
    word: WordItem;
    indexInChunk: number;
    displayText: string;
    emojiSuffix: string;
    width: number;
    fontStr: string;
    fontPx: number;
  }

  const measured: MeasuredWord[] = visibleWords.map((w, idx) => {
    const isActive = idx === activeWordIdx;
    const useSecondary = Boolean(style.mixedSerifAccent && style.secondaryFontFamily && (idx % 2 === 1 || w.emphasized));
    const displayText = formatWordCase(w.text, style.textCase);
    const emojiSuffix = w.emoji ? ` ${w.emoji}` : "";
    const fontPx = useSecondary ? baseFontPx * 1.18 : baseFontPx;
    const fam = useSecondary ? style.secondaryFontFamily! : style.fontFamily;
    const fStyle = useSecondary ? style.secondaryFontStyle ?? "italic" : style.fontStyle;
    const wt = useSecondary && /script|vibes|brush|serif/i.test(fam) ? 400 : style.fontWeight;
    const fontStr = buildFont(displayText, fam, wt, fStyle, fontPx);
    ctx.font = fontStr;
    if ("letterSpacing" in ctx) {
      (ctx as unknown as { letterSpacing: string }).letterSpacing = `${letterSpacing}px`;
    }
    return {
      word: w,
      indexInChunk: idx,
      displayText,
      emojiSuffix,
      width: ctx.measureText(displayText + emojiSuffix).width + (isActive && style.activeWordPill ? 18 * refUnit : 0),
      fontStr,
      fontPx,
    };
  });

  const spaceW = Math.max(baseFontPx * 0.28, 12 * refUnit);
  const lines: MeasuredWord[][] = [];
  let currentLine: MeasuredWord[] = [];
  let currentW = 0;

  for (const mw of measured) {
    const nextW = currentLine.length === 0 ? mw.width : currentW + spaceW + mw.width;
    if (currentLine.length > 0 && nextW > maxRowWidth) {
      lines.push(currentLine);
      currentLine = [mw];
      currentW = mw.width;
    } else {
      currentLine.push(mw);
      currentW = nextW;
    }
  }
  if (currentLine.length > 0) lines.push(currentLine);

  const lineHeights = baseFontPx * style.lineHeight;
  const totalBlockH = lines.length * lineHeights;
  const maxLineW = Math.max(
    ...lines.map((line) => line.reduce((acc, m) => acc + m.width, 0) + spaceW * Math.max(0, line.length - 1))
  );

  const hasPerspective =
    (Math.abs(style.rotateX) >= 1 || Math.abs(style.rotateY) >= 1) &&
    (style.perspectiveDepth ?? 72) > 0;

  const paintMargin = Math.ceil(
    Math.max(85, baseFontPx * 0.8 + (style.glowIntensity + style.extrudeDepth * 3 + style.shadowBlur) * refUnit)
  );
  const bufW = Math.min(2600, Math.ceil(maxLineW + paintMargin * 2));
  const bufH = Math.min(1800, Math.ceil(totalBlockH + paintMargin * 2));

  let target: CanvasRenderingContext2D = ctx;
  if (hasPerspective && typeof document !== "undefined") {
    if (!perspectiveBuf) perspectiveBuf = document.createElement("canvas");
    if (perspectiveBuf.width !== bufW || perspectiveBuf.height !== bufH) {
      perspectiveBuf.width = bufW;
      perspectiveBuf.height = bufH;
    }
    target = perspectiveBuf.getContext("2d")!;
    target.clearRect(0, 0, bufW, bufH);
    target.save();
    target.translate(bufW / 2, bufH / 2);
  } else {
    ctx.save();
  }

  let chunkOffsetY = 0;
  let chunkAlpha = 1;
  let chunkScale = 1;
  if (style.animationMode === "fade-slide") {
    const e = 1 - Math.pow(1 - chunkEnter, 3);
    chunkOffsetY = (1 - e) * 26 * refUnit;
    chunkAlpha = Math.max(0.15, e);
  } else if (style.animationMode === "spring-pop") {
    chunkScale = 0.88 + 0.12 * springEase(chunkEnter);
  } else if (style.animationMode === "bounce") {
    chunkScale = 0.9 + 0.1 * springEase(Math.min(1, chunkElapsed / 0.26));
  }

  if (!hasPerspective) {
    ctx.translate(anchorX, anchorY + chunkOffsetY);
    ctx.globalAlpha = chunkAlpha;
    const skewRad = (style.skewX * Math.PI) / 180;
    ctx.transform(chunkScale, 0, Math.tan(skewRad), chunkScale, 0, 0);
  }

  if (style.backgroundPill) {
    const padX = style.pillPaddingX * refUnit;
    const padY = style.pillPaddingY * refUnit;
    const pillW = maxLineW + padX * 2;
    const pillH = totalBlockH + padY * 1.6;
    target.save();
    target.fillStyle = hexToRgba(style.pillColor, style.pillOpacity);
    target.shadowColor = "rgba(0,0,0,0.52)";
    target.shadowBlur = 28 * refUnit;
    drawRoundedRect(target, -pillW / 2, -pillH / 2, pillW, pillH, style.pillRadius * refUnit);
    target.fill();
    target.strokeStyle = "rgba(255,255,255,0.16)";
    target.lineWidth = Math.max(1, 1.5 * refUnit);
    target.stroke();
    target.restore();
  }

  target.textBaseline = "middle";
  target.textAlign = "left";
  if ("letterSpacing" in target) {
    (target as unknown as { letterSpacing: string }).letterSpacing = `${letterSpacing}px`;
  }

  const startY = -totalBlockH / 2 + lineHeights / 2;

  lines.forEach((line, lineIdx) => {
    const lineW =
      line.reduce((acc, m) => acc + m.width, 0) + spaceW * Math.max(0, line.length - 1);
    let cursorX = -lineW / 2;
    const lineY = startY + lineIdx * lineHeights;

    line.forEach((mw) => {
      const isActive = mw.indexInChunk === activeWordIdx;
      const isPast = mw.indexInChunk < activeWordIdx;
      const wordElapsed = Math.max(0, currentTime - mw.word.start);
      let wScale = 1;
      let wOffsetY = 0;
      if (isActive) {
        if (style.animationMode === "spring-pop") {
          wScale = 1 + 0.12 * springEase(Math.min(1, wordElapsed / 0.18));
        } else if (style.animationMode === "bounce") {
          wScale = 1 + 0.15 * Math.sin(Math.min(1, wordElapsed / 0.24) * Math.PI);
          wOffsetY = -10 * refUnit * Math.sin(Math.min(1, wordElapsed / 0.24) * Math.PI);
        }
      }

      target.save();
      target.translate(cursorX + mw.width / 2, lineY + wOffsetY);
      target.scale(wScale, wScale);
      target.font = mw.fontStr;

      const textX = -mw.width / 2 + (isActive && style.activeWordPill ? 9 * refUnit : 0);

      if (isActive && style.activeWordPill) {
        const px = 14 * refUnit;
        const py = 8 * refUnit;
        const pillColor = mw.word.highlightColor || style.activeWordPillColor;
        target.save();
        target.fillStyle = pillColor;
        target.shadowColor = hexToRgba(pillColor, 0.58);
        target.shadowBlur = 20 * refUnit;
        drawRoundedRect(
          target,
          -mw.width / 2 - px * 0.35,
          -baseFontPx * 0.54 - py * 0.25,
          mw.width + px * 0.7,
          baseFontPx * 1.08 + py * 0.5,
          Math.min(style.pillRadius, 22) * refUnit
        );
        target.fill();
        target.restore();
      }

      paintStyledWord(
        target,
        mw.displayText,
        mw.displayText + mw.emojiSuffix,
        textX,
        0,
        mw.width,
        mw.fontPx,
        false,
        isActive,
        isPast,
        mw.word,
        style,
        refUnit,
        currentTime,
        extDirX,
        extDirY,
        ambientStrength
      );
      target.restore();

      cursorX += mw.width + spaceW;
    });
  });

  if (hasPerspective && perspectiveBuf) {
    target.restore();
    ctx.save();
    ctx.translate(anchorX, anchorY + chunkOffsetY);
    ctx.globalAlpha = chunkAlpha;
    const skewRad = (style.skewX * Math.PI) / 180;
    ctx.transform(chunkScale, 0, Math.tan(skewRad), chunkScale, 0, 0);
    drawPerspectiveProjected(
      ctx,
      perspectiveBuf,
      bufW,
      bufH,
      style.rotateX,
      style.rotateY,
      style.perspectiveDepth ?? 72
    );
    ctx.restore();
  } else {
    ctx.restore();
  }
}
