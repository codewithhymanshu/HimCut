export interface RawTimedWord {
  text: string;
  start: number;
  end: number;
}

const HALLUCINATION_REGEXES = [
  /\[(?:music|applause|laughter|singing|inaudible|silence|cheering|noise|blank_audio)\]/gi,
  /\((?:music|applause|laughter|singing|inaudible|silence)\)/gi,
  /♪+/g,
  /thanks for watching\.?/gi,
  /thank you for watching\.?/gi,
  /thank you so much for watching\.?/gi,
  /please subscribe\.?/gi,
  /subscribe to (?:my|the|our) channel\.?/gi,
  /like,? share,? and subscribe\.?/gi,
  /subtitles by [^\n.]+/gi,
  /transcribed by [^\n.]+/gi,
  /amara\.org/gi,
  /don'?t forget to like/gi,
  /see you in the next video\.?/gi,
  /^\.+$/,
];

const PHANTOM_PHRASES = new Set([
  "thanks for watching",
  "thank you for watching",
  "please subscribe",
  "subscribe",
  "amara.org",
  "music",
  "you",
]);

export function cleanHallucinationText(input: string): string {
  let out = input || "";
  for (const re of HALLUCINATION_REGEXES) {
    out = out.replace(re, " ");
  }
  return out.replace(/\s+/g, " ").trim();
}

function segmentRms(samples: Float32Array, sampleRate: number, startSec: number, endSec: number): number {
  const s = Math.max(0, Math.floor(startSec * sampleRate));
  const e = Math.min(samples.length, Math.max(s + 1, Math.floor(endSec * sampleRate)));
  let sq = 0;
  let count = 0;
  const stride = Math.max(1, Math.floor((e - s) / 1200));
  for (let i = s; i < e; i += stride) {
    sq += samples[i] * samples[i];
    count++;
  }
  return count > 0 ? Math.sqrt(sq / count) : 0;
}

/**
 * Removes silence hallucinations, YouTube outro artifacts, repeated 3x+ loops,
 * and zero-energy phantom words using optional 16kHz audio energy verification.
 */
export function cleanTranscriptWords<T extends RawTimedWord>(
  words: T[],
  samples16k?: Float32Array,
  sampleRate = 16000
): T[] {
  if (!words.length) return [];

  // Compute global RMS reference if audio provided
  let minEnergyThresh = 0;
  if (samples16k && samples16k.length > 0) {
    let totalSq = 0;
    const stride = Math.max(1, Math.floor(samples16k.length / 8000));
    let cnt = 0;
    for (let i = 0; i < samples16k.length; i += stride) {
      totalSq += samples16k[i] * samples16k[i];
      cnt++;
    }
    const globalRms = Math.sqrt(totalSq / Math.max(1, cnt));
    minEnergyThresh = globalRms * 0.045;
  }

  const out: T[] = [];
  let consecutiveSame = 0;

  for (const w of words) {
    const cleaned = cleanHallucinationText(w.text);
    if (!cleaned) continue;

    // Filter single phantom tokens only at edges or low energy
    const lower = cleaned.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
    if (PHANTOM_PHRASES.has(lower) && words.length <= 2) {
      continue;
    }

    // Zero-energy phantom word drop
    if (samples16k && minEnergyThresh > 0) {
      const e = segmentRms(samples16k, sampleRate, w.start, Math.max(w.start + 0.08, w.end));
      if (e < minEnergyThresh) {
        continue;
      }
    }

    // Collapse repeated 3x+ identical hallucination loops
    const prev = out[out.length - 1];
    if (prev && prev.text.toLowerCase() === cleaned.toLowerCase()) {
      consecutiveSame++;
      if (consecutiveSame >= 2) {
        continue;
      }
    } else {
      consecutiveSame = 0;
    }

    // Collapse repeated 2-word bigram loops (e.g., "aaj hum aaj hum aaj hum")
    if (out.length >= 4) {
      const p1 = out[out.length - 1].text.toLowerCase();
      const p2 = out[out.length - 2].text.toLowerCase();
      const p3 = out[out.length - 3].text.toLowerCase();
      const p4 = out[out.length - 4].text.toLowerCase();
      if (p2 === cleaned.toLowerCase() && p4 === cleaned.toLowerCase() && p1 === p3) {
        continue;
      }
    }

    out.push({
      ...w,
      text: cleaned,
      start: Number(Math.max(0, w.start).toFixed(3)),
      end: Number(Math.max(w.start + 0.06, w.end).toFixed(3)),
    });
  }

  return out;
}
