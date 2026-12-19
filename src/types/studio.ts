import type { AspectRatioKey, SupportedLanguageCode } from "@/lib/config";
import type { DepthTemplateId, SegmentLayoutOverride } from "@/lib/depthTemplates";

export type SfxType = "pop" | "whoosh" | "ding" | "click" | "subdrop" | "swish" | "tick";

export type AnimationMode =
  | "spring-pop"
  | "fade-slide"
  | "karaoke"
  | "typewriter"
  | "bounce";

export type CaptionLayoutMode =
  | "inline"
  | "hero-stack" // 2 small clean lead words on top + HUGE stylish focal hero word centered + optional bottom accent
  | "hero-split" // Small lead word left/top + massive script/gold middle word + crisp bottom trail
  | "behind-head-stack"; // Giant 3-line stacked depth monolith sized & auto-positioned around speaker head

export type TextCaseMode = "upper" | "title" | "normal";

export type PresetCategory =
  | "3d-depth"
  | "editorial"
  | "creator"
  | "neon-fx"
  | "script-pop";

export interface WordItem {
  id: string;
  text: string;
  start: number;
  end: number;
  emphasized?: boolean;
  isHero?: boolean;
  highlightColor?: string;
  sfx?: SfxType | null;
  emoji?: string | null;
}

export interface DepthStudioConfig {
  active: boolean;
  templateId: DepthTemplateId;
  behindHeadScale: number; // 0.6..1.8
  yOffsetPct: number; // -25..25
  extrudeDepth: number; // 1..14
  orbitRadius: number; // 160..460
  primaryColor: string;
  contrastColor: string;
  rhythmSeed: number;
  segmentLayouts: Record<number, SegmentLayoutOverride>;
}

export interface CustomDepthPresetRecord {
  id: string;
  name: string;
  createdAt: number;
  config: DepthStudioConfig;
  mask: DepthMaskSettings;
}

export interface CaptionStyle {
  fontFamily: string;
  fontWeight: number;
  fontStyle: "normal" | "italic";
  fontSize: number; // Base px at 1080p height/width scale
  wordsPerLine: number; // 1-6
  textCase: TextCaseMode;
  positionX: number; // 0..100 (% of canvas width)
  positionY: number; // 0..100 (% of canvas height)
  scale: number; // 0.5..2.2
  rotateX: number; // -45..45 deg
  rotateY: number; // -45..45 deg
  skewX: number; // -30..30 deg
  letterSpacing: number; // px
  lineHeight: number; // multiplier e.g. 1.08
  activeColor: string;
  inactiveColor: string;
  secondaryAccent: string;
  strokeWidth: number;
  strokeColor: string;
  glowIntensity: number; // 0..40
  glowColor: string;
  shadowBlur: number;
  shadowOffsetY: number;
  shadowColor: string;
  backgroundPill: boolean;
  pillColor: string;
  pillOpacity: number;
  pillRadius: number;
  pillPaddingX: number;
  pillPaddingY: number;
  activeWordPill: boolean;
  activeWordPillColor: string;
  gradientActive: boolean;
  gradientStart: string;
  gradientEnd: string;
  extrudeDepth: number; // 0..14
  extrudeColor: string;
  perspectiveDepth?: number; // 0..100 true vanishing-point perspective strength
  bevelHighlight?: boolean; // top-left specular bevel & chrome rim on 3D letters
  metallicSheen?: boolean; // soft specular metallic reflection across face
  ambientShadow?: number; // 0..100 directional drop/ambient occlusion depth shadow
  scanSweep: boolean;
  glitchEffect: boolean;
  animationMode: AnimationMode;
  layoutMode?: CaptionLayoutMode;
  heroScale?: number; // Multiplier for the focal BIG word in hero-stack / hero-split (default 2.15)
  supportScale?: number; // Multiplier for small lead/support words (default 0.48)
  heroGap?: number; // Vertical breathing room ratio between lead words and hero word
  heroWordStrategy?: "last" | "middle" | "longest" | "emphasized"; // Which word becomes the BIG focal word
  mixedSerifAccent: boolean;
  secondaryFontFamily?: string; // Paired script/serif/display font for focal hero or emphasized word
  secondaryFontStyle?: "normal" | "italic";
  outlineOnlyInactive?: boolean; // Hollow wireframe inactive words (Perspective X-Ray)
  doubleOutline?: boolean; // Sticker/Comic dual outline pop
  chromeReflection?: boolean; // Liquid gold / chrome metallic band reflection
}

export interface CaptionPreset {
  id: string;
  name: string;
  category: PresetCategory;
  badge?: string;
  viewsLabel?: string;
  description: string;
  googleFont?: string;
  sampleWords: [string, string, string];
  defaultDepthBehind?: boolean;
  style: CaptionStyle;
}

export interface SubjectBounds {
  found: boolean;
  centerX: number; // 0..1 normalized
  headTopY: number; // 0..1 normalized
  headBottomY: number; // 0..1 normalized
  shoulderY: number; // 0..1 normalized
  subjectWidth: number; // 0..1 normalized
  bgLuminance: number; // 0..1 average background brightness behind head area
  recommendedPosY: number; // % canvas height for behind-head text (never hidden!)
  recommendedScale: number; // optimal scale so hero letters peek cleanly on BOTH sides
}

export interface DepthMaskSettings {
  enabled: boolean;
  feather: number; // 0..16 px
  threshold: number; // 0.1..0.9
  layerOrder: "behind" | "front";
  temporalSmoothing?: number; // 0..0.9 EMA frame-to-frame edge stabilizer
  depthShadow?: number; // 0..100 speaker shadow cast onto 3D captions behind
  rimLightEnabled?: boolean; // glowing separation halo on speaker silhouette
  rimLightColor?: string;
  rimLightIntensity?: number; // 0..100
  edgeRefinement?: number; // 0..100 joint-bilateral luminance edge snapping (zero pixelation!)
  autoPosition?: boolean; // AI continuously auto-centers & scales behind-head text from face/head mask
  showMaskPreview?: boolean; // preview alpha matte to dial threshold/feather
}

export interface AudioSettings {
  voiceEnhancerEnabled: boolean;
  voiceEnhancerStrength: number; // 0..100
  sfxVolume: number; // 0..100
  masterVolume: number; // 0..100
  autoSfxApplied?: boolean;
}

export interface RelightSettings {
  presetId: string;
  exposure: number; // -50..50 (glow/brightness boost)
  contrast: number; // 50..180 (%)
  saturation: number; // 0..200 (%)
  warmth: number; // -50..50
  vignette: number; // 0..100
}

export interface CropSettings {
  mode: "cover" | "contain";
  offsetX: number; // -100..100
  offsetY: number; // -100..100
  zoom: number; // 1..2.5
}

export interface ProjectRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  duration: number;
  aspectRatio: AspectRatioKey;
  language: SupportedLanguageCode;
  presetId: string;
  words: WordItem[];
  style: CaptionStyle;
  depthMask: DepthMaskSettings;
  depthStudio?: DepthStudioConfig;
  audio: AudioSettings;
  relight: RelightSettings;
  crop: CropSettings;
  trimStart?: number;
  trimEnd?: number;
  thumbnailDataUrl?: string;
  videoFileName?: string;
  videoMimeType?: string;
  videoSize?: number;
  hasVideoBlob: boolean;
  isDemo?: boolean;
}

export interface VideoBlobRecord {
  projectId: string;
  blob: Blob;
  name: string;
  type: string;
  size: number;
  updatedAt: number;
}

export interface ClipCandidate {
  id: string;
  title: string;
  hookText: string;
  start: number;
  end: number;
  duration: number;
  score: number;
  reasons: string[];
  words: WordItem[];
}
