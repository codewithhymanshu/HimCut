export const BRAND_NAME = "HimCut";
export const STUDIO_NAME = "HimCut Studio";
export const BRAND_TAGLINE = "AI Auto-Captions & 3D Depth Studio — 100% Free Forever";
export const BRAND_DESCRIPTION =
  "Generate studio-grade Hinglish & multilingual animated captions, 3D behind-head depth masking, word-synced SFX, and watermark-free 4K 60fps exports right in your browser. 100% Free. No Login Required.";

export const BRAND_COLORS = {
  cosmic: "#05050A",
  surface: "#0D0E18",
  cyan: "#06B6D4",
  violet: "#7C3AED",
  emerald: "#10B981",
  amber: "#F59E0B",
  textPrimary: "#F4F6FB",
  textMuted: "#94A3B8",
} as const;

export const SUPPORTED_LANGUAGES = [
  { code: "hinglish", label: "Hinglish (Roman Hindi + English)", whisperCode: "hi", transliterate: true },
  { code: "hi", label: "Hindi (Devanagari)", whisperCode: "hi", transliterate: false },
  { code: "en", label: "English", whisperCode: "en", transliterate: false },
  { code: "ta", label: "Tamil (தமிழ்)", whisperCode: "ta", transliterate: false },
  { code: "bn", label: "Bengali (বাংলা)", whisperCode: "bn", transliterate: false },
  { code: "mr", label: "Marathi (मराठी)", whisperCode: "mr", transliterate: false },
  { code: "te", label: "Telugu (తెలుగు)", whisperCode: "te", transliterate: false },
  { code: "gu", label: "Gujarati (ગુજરાતી)", whisperCode: "gu", transliterate: false },
  { code: "kn", label: "Kannada (ಕನ್ನಡ)", whisperCode: "kn", transliterate: false },
  { code: "ml", label: "Malayalam (മലയാളം)", whisperCode: "ml", transliterate: false },
  { code: "pa", label: "Punjabi (ਪੰਜਾਬੀ)", whisperCode: "pa", transliterate: false },
  { code: "ur", label: "Urdu (اردو)", whisperCode: "ur", transliterate: false },
  { code: "auto", label: "Auto-Detect", whisperCode: null, transliterate: false },
] as const;

export type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const WHISPER_MODELS = [
  {
    id: "onnx-community/whisper-small",
    label: "Whisper Small (Best Hindi/Hinglish)",
    sizeHint: "~245 MB cached once",
  },
  {
    id: "onnx-community/whisper-large-v3-turbo",
    label: "Whisper Large-v3-Turbo (Singing Pro)",
    sizeHint: "~580 MB WebGPU/CPU",
  },
  {
    id: "onnx-community/whisper-base",
    label: "Whisper Base (Fast Draft)",
    sizeHint: "~80 MB cached once",
  },
  {
    id: "onnx-community/whisper-tiny",
    label: "Whisper Tiny (Ultra Fast)",
    sizeHint: "~40 MB cached once",
  },
] as const;

export type WhisperModelId = (typeof WHISPER_MODELS)[number]["id"];

export const ASPECT_RATIOS = {
  "9:16": { label: "9:16 Reels/Shorts", width: 1080, height: 1920, short: "9:16" },
  "16:9": { label: "16:9 YouTube", width: 1920, height: 1080, short: "16:9" },
  "1:1": { label: "1:1 Square", width: 1080, height: 1080, short: "1:1" },
  "4:5": { label: "4:5 Feed", width: 1080, height: 1350, short: "4:5" },
} as const;

export type AspectRatioKey = keyof typeof ASPECT_RATIOS;

export const EXPORT_RESOLUTIONS = [
  { id: "720p", label: "720p HD", scale: 2 / 3 },
  { id: "1080p", label: "1080p Full HD", scale: 1 },
  { id: "2k", label: "2K Quad HD", scale: 4 / 3 },
  { id: "4k", label: "4K Ultra HD", scale: 2 },
] as const;

export type ExportResolutionId = (typeof EXPORT_RESOLUTIONS)[number]["id"];

export const ACCEPTED_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-matroska",
  "video/mkv",
];

export const ACCEPTED_VIDEO_EXTENSIONS = ".mp4,.mov,.webm,.mkv";
