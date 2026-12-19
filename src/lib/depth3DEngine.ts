import type {
  DepthMaskSettings,
  DepthStudioConfig,
  WordItem,
} from "@/types/studio";
import {
  CRIMSON_RHYTHM_CYCLE,
  DEPTH_STUDIO_GOOGLE_FONTS,
  getDepthTemplateById,
  type SegmentLayoutOverride,
} from "@/lib/depthTemplates";
import {
  draw3DOrbitRibbon,
  drawCurvedArcText,
  drawEchoStack,
  drawPerspectiveText,
  drawTiltedStickerPill,
  springPopScale,
} from "@/lib/depthPrimitives";
import {
  drawForegroundSubjectCutout,
  getLatestSubjectBounds,
} from "@/lib/depthMasker";
import { hasDevanagari } from "@/lib/hinglishTransliterator";
import { hexToRgba } from "@/lib/utils";

export interface DepthSegment {
  index: number;
  words: WordItem[];
  start: number;
  end: number;
  layout: Exclude<SegmentLayoutOverride, "auto">;
  heroWordIndex: number;
}

type SegmenterLike = Parameters<typeof drawForegroundSubjectCutout>[4];

let depthFontsReadyPromise: Promise<void> | null = null;

/**
 * Ensures all 10 3D Depth Studio Google Fonts are loaded via document.fonts.ready.
 */
export function ensureDepthFontsLoaded(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (depthFontsReadyPromise) return depthFontsReadyPromise;

  const id = "himcut-depth-studio-fonts";
  if (!document.getElementById(id)) {
    const query = DEPTH_STUDIO_GOOGLE_FONTS.map((f) => {
      const encoded = encodeURIComponent(f).replace(/%20/g, "+");
      if (f === "Anton" || f === "Bebas Neue" || f === "Archivo Black") {
        return `family=${encoded}`;
      }
      if (f === "Alex Brush" || f === "Great Vibes") {
        return `family=${encoded}`;
      }
      if (f === "Space Mono") {
        return `family=${encoded}:wght@400;700`;
      }
      if (f === "Playfair Display") {
        return `family=${encoded}:ital,wght@0,700;0,900;1,700;1,900`;
      }
      if (f === "Montserrat") {
        return `family=${encoded}:ital,wght@0,700;0,800;0,900;1,700;1,800;1,900`;
      }
      return `family=${encoded}:wght@600;700;800`;
    }).join("&");

    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.crossOrigin = "anonymous";
    link.href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
    document.head.appendChild(link);
  }

  depthFontsReadyPromise = (async () => {
    if ("fonts" in document) {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    }
  })();

  return depthFontsReadyPromise;
}

function fontStr(
  text: string,
  family: string,
  weight: number | string,
  style: "normal" | "italic",
  sizePx: number
): string {
  const safeFamily = hasDevanagari(text)
    ? `"Noto Sans Devanagari", "${family}", sans-serif`
    : `"${family}", "Anton", sans-serif`;
  return `${style} ${weight} ${Math.round(sizePx)}px ${safeFamily}`;
}

function resolveSegmentLayout(
  templateId: DepthStudioConfig["templateId"],
  segIndex: number,
  override: SegmentLayoutOverride | undefined,
  rhythmSeed: number
): Exclude<SegmentLayoutOverride, "auto"> {
  if (override && override !== "auto") return override;

  if (templateId === "crimson-depth-editorial") {
    return CRIMSON_RHYTHM_CYCLE[(segIndex + rhythmSeed) % CRIMSON_RHYTHM_CYCLE.length];
  }
  if (templateId === "dual-layer-echo-stack") return "echo_stack";
  if (templateId === "orbit-ribbon-3d") return "orbit_ribbon";
  if (templateId === "perspective-wall-3d") return "perspective_wall";
  if (templateId === "glass-prism-depth") return "glass_prism";
  if (templateId === "editorial-zine-3d") return "zine_cutout";
  return "cyber_glitch";
}

function chooseHeroWordIdx(words: WordItem[]): number {
  const explicit = words.findIndex((w) => w.isHero);
  if (explicit !== -1) return explicit;
  const emph = words.findIndex((w) => w.emphasized);
  if (emph !== -1) return emph;
  // Prefer longest word (minimum length >= 2), breaking ties toward last word
  let bestIdx = words.length - 1;
  let bestLen = -1;
  words.forEach((w, idx) => {
    const cleanLen = w.text.replace(/[^a-zA-Z0-9\u0900-\u097F]/g, "").length;
    if (cleanLen >= bestLen) {
      bestLen = cleanLen;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

/**
 * Segments words into rhythmic 2–4 word units aligned with natural pauses and layout overrides.
 */
export function buildDepthSegments(
  words: WordItem[],
  config: DepthStudioConfig,
  wordsPerLine = 3
): DepthSegment[] {
  if (!words.length) return [];
  const targetSize = Math.max(2, Math.min(4, Math.round(wordsPerLine || 3)));
  const rawGroups: WordItem[][] = [];
  let buf: WordItem[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = buf[buf.length - 1];
    const gap = prev ? w.start - prev.end : 0;

    if (buf.length > 0 && (buf.length >= targetSize || gap > 0.62)) {
      rawGroups.push(buf);
      buf = [];
    }
    buf.push(w);
  }
  if (buf.length > 0) rawGroups.push(buf);

  return rawGroups.map((group, idx) => ({
    index: idx,
    words: group,
    start: group[0].start,
    end: Math.max(group[group.length - 1].end, group[0].start + 0.28),
    layout: resolveSegmentLayout(
      config.templateId,
      idx,
      config.segmentLayouts?.[idx],
      config.rhythmSeed ?? 0
    ),
    heroWordIndex: chooseHeroWordIdx(group),
  }));
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: number | string,
  style: "normal" | "italic",
  desiredPx: number,
  maxWidth: number
): number {
  let px = desiredPx;
  ctx.font = fontStr(text, family, weight, style, px);
  const w = ctx.measureText(text).width;
  if (w > maxWidth && w > 1) {
    px = Math.max(24, px * (maxWidth / w));
  }
  return px;
}

/**
 * Draws Stage 2 (Layer A — Behind Subject) OR Stage 4 (Layer B — Foreground)
 * for any of the 7 architecturally distinct 3D Depth templates.
 */
function renderDepthLayer(
  ctx: CanvasRenderingContext2D,
  layer: "A" | "B",
  width: number,
  height: number,
  seg: DepthSegment,
  activeWordIdx: number,
  config: DepthStudioConfig,
  currentTime: number
) {
  const tmpl = getDepthTemplateById(config.templateId);
  const refUnit = Math.min(width, height) / 1080;
  const primary = config.primaryColor || tmpl.primaryColor;
  const contrast = config.contrastColor || tmpl.contrastColor;
  const cream = tmpl.creamColor;

  const bounds = getLatestSubjectBounds();
  const baseScale = config.behindHeadScale || 1;
  const yOffsetPx = ((config.yOffsetPct ?? 0) / 100) * height;
  const behindAnchorY =
    (bounds.found && bounds.headTopY > 0.08
      ? Math.max(0.18, Math.min(0.42, bounds.headTopY + 0.04)) * height
      : height * 0.3) + yOffsetPx;
  const fgAnchorY = height * 0.68 + yOffsetPx * 0.35;
  const centerX = bounds.found ? Math.max(0.32, Math.min(0.68, bounds.centerX)) * width : width * 0.5;
  const heroWord = seg.words[seg.heroWordIndex] ?? seg.words[0];
  const heroText = heroWord.text.toUpperCase();
  const leadWords = seg.words.filter((_, i) => i !== seg.heroWordIndex);
  const segElapsed = Math.max(0, currentTime - seg.start);
  const pop = springPopScale(segElapsed, 0.28);

  const layout = seg.layout;

  // =========================================================================
  // TEMPLATE 1: CRIMSON DEPTH EDITORIAL (7 EXACT ARCHITECTURAL LAYOUTS!)
  // =========================================================================
  if (layout === "behind_hero_cursive") {
    if (layer === "A") {
      // Giant full-width #EF233C Anton hero word with crimson glow BEHIND head!
      const px = fitFontSize(
        ctx,
        heroText,
        "Anton",
        400,
        "normal",
        280 * refUnit * baseScale,
        width * 0.94
      );
      ctx.save();
      ctx.translate(width * 0.5, behindAnchorY);
      ctx.scale(pop, pop);
      ctx.font = fontStr(heroText, "Anton", 400, "normal", px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = primary;
      ctx.shadowBlur = 42 * refUnit;
      ctx.fillStyle = primary;
      ctx.fillText(heroText, 0, 0);
      ctx.shadowBlur = 14 * refUnit;
      ctx.fillText(heroText, 0, 0);
      ctx.restore();
    } else if (leadWords.length > 0) {
      // White Alex Brush cursive lead-in overlapping top-left IN FRONT!
      const cursiveText = leadWords.map((w) => w.text.toLowerCase()).join(" ");
      const cPx = fitFontSize(
        ctx,
        cursiveText,
        "Alex Brush",
        400,
        "normal",
        96 * refUnit * baseScale,
        width * 0.78
      );
      ctx.save();
      ctx.translate(width * 0.34, behindAnchorY - 92 * refUnit * baseScale);
      ctx.rotate(-0.06);
      ctx.font = fontStr(cursiveText, "Alex Brush", 400, "normal", cPx);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.88)";
      ctx.shadowBlur = 18 * refUnit;
      ctx.shadowOffsetY = 6 * refUnit;
      ctx.fillStyle = contrast;
      ctx.fillText(cursiveText, 0, 0);
      ctx.restore();
    }
    return;
  }

  if (layout === "behind_white_glow_giant") {
    if (layer === "A") {
      // Punchy 1–2 words tall white Anton with soft crimson outer glow BEHIND head!
      const phrase = seg.words.slice(0, 2).map((w) => w.text.toUpperCase()).join(" ");
      const px = fitFontSize(
        ctx,
        phrase,
        "Anton",
        400,
        "normal",
        255 * refUnit * baseScale,
        width * 0.94
      );
      ctx.save();
      ctx.translate(width * 0.5, behindAnchorY + 8 * refUnit);
      ctx.scale(pop, pop);
      ctx.font = fontStr(phrase, "Anton", 400, "normal", px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = primary;
      ctx.shadowBlur = 52 * refUnit;
      ctx.fillStyle = hexToRgba(primary, 0.55);
      ctx.fillText(phrase, 0, 0);
      ctx.shadowBlur = 22 * refUnit;
      ctx.fillStyle = contrast;
      ctx.fillText(phrase, 0, 0);
      ctx.restore();
    }
    return;
  }

  if (layout === "floating_cursive_minimal") {
    if (layer === "B") {
      const phrase = seg.words.map((w) => w.text.toLowerCase()).join(" ");
      const px = fitFontSize(
        ctx,
        phrase,
        "Alex Brush",
        400,
        "normal",
        104 * refUnit * baseScale,
        width * 0.84
      );
      const drift = Math.sin(currentTime * 1.8) * 10 * refUnit;
      ctx.save();
      ctx.translate(width * 0.5, fgAnchorY - 26 * refUnit + drift);
      ctx.scale(0.92 + 0.08 * pop, 0.92 + 0.08 * pop);
      ctx.font = fontStr(phrase, "Alex Brush", 400, "normal", px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 24 * refUnit;
      ctx.fillStyle = contrast;
      ctx.fillText(phrase, 0, 0);
      ctx.restore();
    }
    return;
  }

  if (layout === "punch_foreground_italic") {
    if (layer === "B") {
      const text = heroWord.text;
      const px = fitFontSize(
        ctx,
        text,
        "Montserrat",
        900,
        "italic",
        128 * refUnit * baseScale,
        width * 0.82
      );
      ctx.save();
      ctx.translate(width * 0.5, fgAnchorY - 12 * refUnit);
      ctx.scale(pop, pop);
      ctx.font = fontStr(text, "Montserrat", 900, "italic", px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.9)";
      ctx.shadowBlur = 24 * refUnit;
      ctx.shadowOffsetY = 8 * refUnit;
      ctx.fillStyle = contrast;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
    return;
  }

  if (layout === "two_tone_stacked_pair") {
    if (layer === "B") {
      const topText = seg.words.length > 1 ? seg.words[0].text.toLowerCase() : "";
      const botText = (seg.words.length > 1 ? seg.words.slice(1).map((w) => w.text).join(" ") : heroWord.text).toUpperCase();
      const topPx = 56 * refUnit * baseScale;
      const botPx = fitFontSize(
        ctx,
        botText,
        "Montserrat",
        900,
        "italic",
        142 * refUnit * baseScale,
        width * 0.88
      );
      ctx.save();
      ctx.translate(width * 0.5, fgAnchorY);
      ctx.scale(pop, pop);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      if (topText) {
        ctx.font = fontStr(topText, "Montserrat", 800, "normal", topPx);
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 14 * refUnit;
        ctx.fillStyle = contrast;
        ctx.fillText(topText, 0, -botPx * 0.62);
      }

      ctx.font = fontStr(botText, "Montserrat", 900, "italic", botPx);
      ctx.shadowColor = primary;
      ctx.shadowBlur = 32 * refUnit;
      ctx.fillStyle = primary;
      ctx.fillText(botText, 0, 8 * refUnit);
      ctx.restore();
    }
    return;
  }

  if (layout === "staggered_tilted_pills") {
    if (layer === "B") {
      const pills = seg.words.slice(0, 4);
      const startY = fgAnchorY - ((pills.length - 1) * 76 * refUnit) / 2;
      const pFontPx = 58 * refUnit * Math.min(1.25, baseScale);

      pills.forEach((w, idx) => {
        if (idx > activeWordIdx && currentTime < w.start - 0.05) return;
        const wordPop = springPopScale(Math.max(0, currentTime - w.start), 0.24);
        const isCrimson = idx % 2 === 0;
        const staggerX = (idx % 2 === 0 ? -48 : 52) * refUnit;
        drawTiltedStickerPill(
          ctx,
          w.text,
          width * 0.5 + staggerX,
          startY + idx * 78 * refUnit,
          {
            font: fontStr(w.text, "Montserrat", 900, "italic", pFontPx),
            bgColor: isCrimson ? primary : cream,
            textColor: isCrimson ? contrast : primary,
            angleDeg: isCrimson ? -4 : 3,
            scale: wordPop,
            padX: 28,
            padY: 14,
            radius: 14,
            glowColor: isCrimson ? primary : undefined,
            refUnit,
          }
        );
      });
    }
    return;
  }

  if (layout === "face_wrap_curved_arc") {
    if (layer === "B") {
      const phrase = seg.words.map((w) => w.text).join(" ");
      const radius = (config.orbitRadius || 290) * refUnit;
      const spokenCount = seg.words.filter((_, i) => i <= activeWordIdx).length;
      const ratio = Math.max(0.18, spokenCount / Math.max(1, seg.words.length));
      drawCurvedArcText(
        ctx,
        phrase,
        centerX + 34 * refUnit,
        (bounds.found ? bounds.shoulderY - 0.06 : 0.48) * height + yOffsetPx * 0.4,
        radius,
        {
          font: fontStr(phrase, "Alex Brush", 400, "normal", 66 * refUnit * Math.min(1.2, baseScale)),
          color: contrast,
          glowColor: primary,
          centerAngleRad: Math.PI * 0.36, // lower-right face/collar upright curve!
          letterSpacingPx: 3,
          visibleRatio: ratio,
          refUnit,
        }
      );
    }
    return;
  }

  // =========================================================================
  // TEMPLATE 2: 3D ECHO TUNNEL STACK
  // =========================================================================
  if (layout === "echo_stack") {
    if (layer === "A") {
      const px = fitFontSize(
        ctx,
        heroText,
        "Archivo Black",
        400,
        "normal",
        165 * refUnit * baseScale,
        width * 0.9
      );
      drawEchoStack(ctx, heroText, width * 0.5, behindAnchorY + 26 * refUnit, {
        font: fontStr(heroText, "Archivo Black", 400, "normal", px),
        solidColor: primary,
        strokeColor: primary,
        copies: Math.max(3, Math.min(5, Math.round((config.extrudeDepth ?? 5) / 2) * 2 + 1)),
        spacingPx: px * 0.86,
        timeSec: currentTime,
        refUnit,
      });
    } else {
      const line = seg.words.map((w) => w.text.toUpperCase()).join(" ");
      const px = fitFontSize(ctx, line, "Montserrat", 900, "normal", 62 * refUnit, width * 0.84);
      ctx.save();
      ctx.font = fontStr(line, "Montserrat", 900, "normal", px);
      const tw = ctx.measureText(line).width;
      const progress = Math.max(0.08, Math.min(1, (currentTime - seg.start) / Math.max(0.25, seg.end - seg.start)));
      // Animated translucent Electric Gold swipe highlight bar
      ctx.fillStyle = hexToRgba(primary, 0.35);
      ctx.beginPath();
      ctx.roundRect(
        width * 0.5 - tw / 2 - 18 * refUnit,
        fgAnchorY - px * 0.62,
        (tw + 36 * refUnit) * progress,
        px * 1.24,
        10 * refUnit
      );
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 16 * refUnit;
      ctx.fillStyle = contrast;
      ctx.fillText(line, width * 0.5, fgAnchorY);
      ctx.restore();
    }
    return;
  }

  // =========================================================================
  // TEMPLATE 3: 3D ORBIT & RIBBON WRAP
  // =========================================================================
  if (layout === "orbit_ribbon") {
    const rX = (config.orbitRadius || 320) * refUnit;
    const rY = rX * 0.34;
    const phase = currentTime * 0.95;
    const items = seg.words.map((w, idx) => ({
      text: w.text,
      isActive: idx === activeWordIdx,
    }));
    draw3DOrbitRibbon(
      ctx,
      items,
      centerX,
      behindAnchorY + 90 * refUnit,
      rX,
      rY,
      phase,
      layer === "A" ? "back" : "front",
      {
        font: fontStr(heroText, "Syne", 800, "normal", 48 * refUnit * Math.min(1.25, baseScale)),
        frontColor: contrast,
        backColor: "rgba(226,232,240,0.65)",
        activeColor: primary,
        refUnit,
      }
    );
    return;
  }

  // =========================================================================
  // TEMPLATE 4: 3D PERSPECTIVE BLOCK WALL
  // =========================================================================
  if (layout === "perspective_wall") {
    if (layer === "A") {
      const px = fitFontSize(
        ctx,
        heroText,
        "Archivo Black",
        400,
        "normal",
        210 * refUnit * baseScale,
        width * 0.88
      );
      drawPerspectiveText(ctx, heroText, width * 0.5, behindAnchorY + 12 * refUnit, {
        font: fontStr(heroText, "Archivo Black", 400, "normal", px),
        faceColor: primary,
        extrudeColor: "#312E81",
        layers: Math.max(4, config.extrudeDepth ?? 8),
        skewYDeg: seg.index % 2 === 0 ? -12 : 12,
        scaleX: 0.96,
        glowColor: primary,
        refUnit,
      });
    } else {
      // Vertical 90° kinetic side-rail words + slam impact bar
      const railText = seg.words.map((w) => w.text.toUpperCase()).join(" · ");
      ctx.save();
      ctx.translate(width * 0.1, height * 0.56);
      ctx.rotate(-Math.PI / 2);
      ctx.font = fontStr(railText, "Anton", 400, "normal", 48 * refUnit);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = contrast;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 16 * refUnit;
      ctx.fillText(railText, 0, 0);
      ctx.restore();

      // Impact slam bar bottom
      ctx.save();
      const barW = 240 * refUnit * pop;
      ctx.fillStyle = primary;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 22 * refUnit;
      ctx.fillRect(width * 0.5 - barW / 2, fgAnchorY + 52 * refUnit, barW, 8 * refUnit);
      ctx.font = fontStr(heroText, "Montserrat", 900, "italic", 72 * refUnit);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = contrast;
      ctx.fillText(seg.words[activeWordIdx]?.text.toUpperCase() || heroText, width * 0.5, fgAnchorY);
      ctx.restore();
    }
    return;
  }

  // =========================================================================
  // TEMPLATE 5: 3D GLASS PRISM PARALLAX
  // =========================================================================
  if (layout === "glass_prism") {
    if (layer === "A") {
      const driftX = Math.sin(currentTime * 1.1) * 18 * refUnit;
      const px = fitFontSize(
        ctx,
        heroText,
        "Bebas Neue",
        400,
        "normal",
        270 * refUnit * baseScale,
        width * 0.94
      );
      ctx.save();
      ctx.translate(width * 0.5 + driftX, behindAnchorY + 8 * refUnit);
      ctx.font = fontStr(heroText, "Bebas Neue", 400, "normal", px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const chrome = ctx.createLinearGradient(-px, -px * 0.45, px, px * 0.45);
      const sweep = ((currentTime * 0.7) % 1);
      chrome.addColorStop(0, "#475569");
      chrome.addColorStop(Math.max(0.05, sweep - 0.15), "#E2E8F0");
      chrome.addColorStop(Math.min(0.95, sweep), "#FFFFFF");
      chrome.addColorStop(Math.min(0.99, sweep + 0.15), primary);
      chrome.addColorStop(1, "#334155");
      ctx.fillStyle = chrome;
      ctx.shadowColor = hexToRgba(primary, 0.5);
      ctx.shadowBlur = 32 * refUnit;
      ctx.fillText(heroText, 0, 0);
      ctx.restore();
    } else {
      // Frosted glassmorphic card with 1px cyan-white border & Neon Cyan active word
      const line = seg.words.map((w) => w.text).join(" ");
      const px = fitFontSize(ctx, line, "Syne", 800, "normal", 56 * refUnit, width * 0.8);
      ctx.save();
      ctx.font = fontStr(line, "Syne", 800, "normal", px);
      const tw = ctx.measureText(line).width;
      const cw = tw + 68 * refUnit;
      const ch = px + 44 * refUnit;
      const cx = width * 0.5 - cw / 2;
      const cy = fgAnchorY - ch / 2;

      ctx.fillStyle = "rgba(15, 23, 42, 0.58)";
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = 28 * refUnit;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, ch, 22 * refUnit);
      ctx.closePath();
      ctx.fill();

      const borderGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
      borderGrad.addColorStop(0, hexToRgba(primary, 0.85));
      borderGrad.addColorStop(0.5, "rgba(255,255,255,0.65)");
      borderGrad.addColorStop(1, hexToRgba(primary, 0.35));
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = Math.max(1.5, 2 * refUnit);
      ctx.stroke();

      // Render words with glowing active word
      let curX = width * 0.5 - tw / 2;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const sp = ctx.measureText(" ").width;
      seg.words.forEach((w, idx) => {
        const isAct = idx === activeWordIdx;
        ctx.save();
        ctx.shadowColor = isAct ? primary : "transparent";
        ctx.shadowBlur = isAct ? 18 * refUnit : 0;
        ctx.fillStyle = isAct ? primary : contrast;
        ctx.fillText(w.text, curX, fgAnchorY);
        ctx.restore();
        curX += ctx.measureText(w.text).width + sp;
      });
      ctx.restore();
    }
    return;
  }

  // =========================================================================
  // TEMPLATE 6: EDITORIAL MAGAZINE CUTOUT
  // =========================================================================
  if (layout === "zine_cutout") {
    if (layer === "A") {
      const px = fitFontSize(
        ctx,
        heroText,
        "Playfair Display",
        900,
        "normal",
        205 * refUnit * baseScale,
        width * 0.94
      );
      ctx.save();
      ctx.translate(width * 0.5, behindAnchorY);
      ctx.font = fontStr(heroText, "Playfair Display", 900, "normal", px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FEF9C3";
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 32 * refUnit;
      ctx.fillText(heroText, 0, 0);
      ctx.restore();
    } else {
      const activeText = seg.words.map((w) => w.text).join(" ");
      drawTiltedStickerPill(ctx, activeText, width * 0.5, fgAnchorY, {
        font: fontStr(activeText, "Playfair Display", 900, "italic", 56 * refUnit),
        bgColor: "#F5F0DC",
        textColor: "#18181B",
        angleDeg: seg.index % 2 === 0 ? -3 : 3,
        scale: 0.92 + 0.08 * pop,
        padX: 30,
        padY: 16,
        radius: 4,
        refUnit,
      });

      // Hand-drawn crimson brush underline
      const progress = Math.max(0.1, Math.min(1, segElapsed / 0.35));
      ctx.save();
      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(4, 7 * refUnit);
      ctx.lineCap = "round";
      ctx.beginPath();
      const uw = 320 * refUnit * progress;
      ctx.moveTo(width * 0.5 - 160 * refUnit, fgAnchorY + 54 * refUnit);
      ctx.quadraticCurveTo(
        width * 0.5,
        fgAnchorY + 42 * refUnit,
        width * 0.5 - 160 * refUnit + uw,
        fgAnchorY + 56 * refUnit
      );
      ctx.stroke();
      ctx.restore();

      // Space Mono editorial side tag
      ctx.save();
      ctx.font = fontStr("EDIT", "Space Mono", 700, "normal", 22 * refUnit);
      ctx.textAlign = "right";
      ctx.fillStyle = "#FEF9C3";
      ctx.fillText(`FIG.${String(seg.index + 1).padStart(2, "0")} // HIMCUT`, width * 0.92, fgAnchorY - 68 * refUnit);
      ctx.restore();
    }
    return;
  }

  // =========================================================================
  // TEMPLATE 7: NEON DEPTH CYBER-GLITCH
  // =========================================================================
  if (layer === "A") {
    const px = fitFontSize(
      ctx,
      heroText,
      "Oswald",
      700,
      "normal",
      245 * refUnit * baseScale,
      width * 0.92
    );
    const onsetJitter = segElapsed < 0.22 ? Math.sin(currentTime * 68) * 10 * refUnit : Math.sin(currentTime * 18) * 2 * refUnit;
    ctx.save();
    ctx.translate(width * 0.5, behindAnchorY + 6 * refUnit);
    ctx.font = fontStr(heroText, "Oswald", 700, "normal", px);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // 3-channel RGB chromatic split
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = "#06B6D4";
    ctx.fillText(heroText, -4 * refUnit - onsetJitter, 0);
    ctx.fillStyle = "#F43F5E";
    ctx.fillText(heroText, 4 * refUnit + onsetJitter, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(heroText, 0, 0);
    // Micro glitch horizontal slice flash on word onset
    if (segElapsed < 0.16) {
      ctx.fillStyle = hexToRgba(primary, 0.45);
      ctx.fillRect(-width * 0.45, Math.sin(currentTime * 90) * px * 0.35, width * 0.9, 6 * refUnit);
    }
    ctx.restore();
  } else {
    // Glowing Cyber HUD brackets [ WORD ] + laser underline sweep
    const slam = (seg.words[activeWordIdx]?.text || heroText).toUpperCase();
    const hudStr = `[  ${slam}  ]`;
    const px = fitFontSize(ctx, hudStr, "Space Mono", 700, "normal", 66 * refUnit, width * 0.88);
    ctx.save();
    ctx.translate(width * 0.5, fgAnchorY);
    ctx.scale(pop, pop);
    ctx.font = fontStr(hudStr, "Space Mono", 700, "normal", px);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = primary;
    ctx.shadowBlur = 24 * refUnit;
    ctx.fillStyle = contrast;
    ctx.fillText(hudStr, 0, 0);
    // Laser underline sweep
    const tw = ctx.measureText(hudStr).width;
    const sweepX = ((currentTime * 1.4) % 1) * tw - tw / 2;
    ctx.fillStyle = primary;
    ctx.fillRect(-tw / 2, px * 0.68, tw, 3 * refUnit);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(sweepX - 24 * refUnit, px * 0.66, 48 * refUnit, 7 * refUnit);
    ctx.restore();
  }
}

/**
 * Returns true ONLY when the given layout actually draws Layer A behind the speaker's head.
 * Foreground-only layouts completely skip MediaPipe AI segmentation during export (3x–5x faster!).
 */
export function depthLayoutUsesLayerA(layout: Exclude<SegmentLayoutOverride, "auto">): boolean {
  return (
    layout === "behind_hero_cursive" ||
    layout === "behind_white_glow_giant" ||
    layout === "echo_stack" ||
    layout === "orbit_ribbon" ||
    layout === "perspective_wall" ||
    layout === "glass_prism" ||
    layout === "zine_cutout" ||
    layout === "cyber_glitch"
  );
}

/**
 * Shared 4-Stage Dual-Layer 3D Depth Compositing Pipeline.
 * Executed identically in VideoCanvas.tsx (60fps) AND exportEngine.ts (WebCodecs / MediaRecorder)!
 */
export function renderDepth3DComposite(
  targetCtx: CanvasRenderingContext2D,
  bgCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  words: WordItem[],
  depthConfig: DepthStudioConfig,
  depthMask: DepthMaskSettings,
  segmenter: SegmenterLike | null,
  currentTime: number,
  timestampMs: number,
  wordsPerLine = 3,
  perf?: { fast256?: boolean; reusePrevMask?: boolean }
) {
  // Stage 1: Base Video + Relight/Color Grade already drawn on bgCanvas
  targetCtx.drawImage(bgCanvas, 0, 0, width, height);

  if (!words.length) return;
  const segments = buildDepthSegments(words, depthConfig, wordsPerLine);
  const seg = segments.find(
    (s) => currentTime >= s.start - 0.05 && currentTime <= s.end + 0.14
  );
  if (!seg) return;

  let activeWordIdx = 0;
  for (let i = 0; i < seg.words.length; i++) {
    if (currentTime >= seg.words[i].start - 0.03) activeWordIdx = i;
  }

  const needsLayerA = depthLayoutUsesLayerA(seg.layout);

  // Stage 2: Layer A (Behind Subject) — skip completely for foreground-only layouts!
  if (needsLayerA) {
    renderDepthLayer(targetCtx, "A", width, height, seg, activeWordIdx, depthConfig, currentTime);
  }

  // Stage 3: AI Foreground Cutout — SMART SKIP when no Layer A caption is active!
  if (depthMask.enabled && segmenter && (needsLayerA || depthMask.showMaskPreview)) {
    drawForegroundSubjectCutout(
      targetCtx,
      bgCanvas,
      width,
      height,
      segmenter,
      depthMask,
      timestampMs,
      perf
    );
  }

  // Stage 4: Layer B (Foreground — cursive, pills, curved arc, glass cards, front orbit, HUD brackets)
  if (!depthMask.showMaskPreview) {
    renderDepthLayer(targetCtx, "B", width, height, seg, activeWordIdx, depthConfig, currentTime);
  }
}
