// Re-export from the upgraded studio-grade 16kHz audioExtractor module
export {
  extract16kMonoFloat32,
  extractClean16kWavBlob,
  extractAudioFromBlob,
  alignLyricsToVocalRegions,
  buildSilentAudioBuffer,
  encode16kPcmWav,
  type ExtractedAudioResult,
} from "@/lib/audioExtractor";
