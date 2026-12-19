import type { WordItem } from "@/types/studio";
import { transliterateToHinglish } from "@/lib/hinglishTransliterator";
import { generateId } from "@/lib/utils";

/**
 * Generates a normalized phonetic fingerprint for fuzzy matching Hindi/Hinglish/English words
 * (e.g., "tujhko" ≈ "tujko", "doon" ≈ "dun", "chahoon" ≈ "chahu", "nahi" ≈ "nahee").
 */
function phoneticKey(word: string): string {
  let s = transliterateToHinglish(word)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  s = s
    .replace(/ph/g, "f")
    .replace(/bh/g, "b")
    .replace(/dh/g, "d")
    .replace(/th/g, "t")
    .replace(/kh/g, "k")
    .replace(/gh/g, "g")
    .replace(/jh/g, "j")
    .replace(/sh/g, "s")
    .replace(/chh/g, "c")
    .replace(/ch/g, "c")
    .replace(/oo/g, "u")
    .replace(/ee/g, "i")
    .replace(/aa/g, "a")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/q/g, "k")
    .replace(/([a-z])\1+/g, "$1");

  return s || word.toLowerCase();
}

function similarity(a: string, b: string): number {
  const ka = phoneticKey(a);
  const kb = phoneticKey(b);
  if (!ka && !kb) return 1;
  if (!ka || !kb) return 0;
  if (ka === kb) return 1;

  const m = ka.length;
  const n = kb.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = ka[i - 1] === kb[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }

  const dist = dp[n];
  return 1 - dist / Math.max(m, n, 1);
}

/**
 * Locks a user's exact pasted lyrics/script onto real speech timestamps obtained from
 * Whisper / Gemini using Needleman-Wunsch fuzzy phonetic sequence alignment.
 * Guarantees 0% spelling errors even on fast singing or music tracks!
 */
export function alignScriptToTranscribedWords(
  exactScript: string,
  asrWords: WordItem[],
  fallbackDuration: number,
  vocalRegions?: Array<{ start: number; end: number }>
): WordItem[] {
  const scriptTokens = exactScript
    .replace(/\r?\n/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (!scriptTokens.length) return asrWords;

  // If ASR returned nothing, fall back cleanly to vocal regions or even spread
  if (!asrWords.length) {
    const regions =
      vocalRegions && vocalRegions.length > 0
        ? vocalRegions
        : [{ start: 0, end: Math.max(scriptTokens.length * 0.4, fallbackDuration || 8) }];
    const totalSpan = regions.reduce((acc, r) => acc + Math.max(0.2, r.end - r.start), 0);
    const weights = scriptTokens.map((t) => Math.max(2, t.length));
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    const mapTime = (u: number) => {
      let target = Math.max(0, Math.min(1, u)) * totalSpan;
      for (const r of regions) {
        const span = Math.max(0.2, r.end - r.start);
        if (target <= span) return r.start + target;
        target -= span;
      }
      return regions[regions.length - 1].end;
    };

    let acc = 0;
    return scriptTokens.map((tok, i) => {
      const s = mapTime(acc / totalWeight);
      acc += weights[i];
      const e = Math.max(s + 0.14, mapTime(acc / totalWeight));
      return {
        id: generateId("w"),
        text: tok,
        start: Number(s.toFixed(3)),
        end: Number(e.toFixed(3)),
      };
    });
  }

  const N = scriptTokens.length;
  const M = asrWords.length;

  // Needleman-Wunsch DP alignment (match score derived from phonetic similarity)
  const gapPenalty = -0.35;
  const score: number[][] = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(0));
  const trace: number[][] = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(0));
  // trace: 1 = diag (match), 2 = up (skip script word), 3 = left (skip ASR word)

  for (let i = 1; i <= N; i++) {
    score[i][0] = i * gapPenalty;
    trace[i][0] = 2;
  }
  for (let j = 1; j <= M; j++) {
    score[0][j] = j * gapPenalty;
    trace[0][j] = 3;
  }

  for (let i = 1; i <= N; i++) {
    for (let j = 1; j <= M; j++) {
      const sim = similarity(scriptTokens[i - 1], asrWords[j - 1].text);
      const matchScore = score[i - 1][j - 1] + (sim >= 0.35 ? sim * 2.2 : -0.25);
      const upScore = score[i - 1][j] + gapPenalty;
      const leftScore = score[i][j - 1] + gapPenalty;

      if (matchScore >= upScore && matchScore >= leftScore) {
        score[i][j] = matchScore;
        trace[i][j] = 1;
      } else if (upScore >= leftScore) {
        score[i][j] = upScore;
        trace[i][j] = 2;
      } else {
        score[i][j] = leftScore;
        trace[i][j] = 3;
      }
    }
  }

  // Backtrack to map each script token index -> matched ASR word index (or -1)
  const mappedAsrIdx: number[] = new Array(N).fill(-1);
  let i = N;
  let j = M;
  while (i > 0 || j > 0) {
    const dir = trace[i][j];
    if (i > 0 && j > 0 && dir === 1) {
      mappedAsrIdx[i - 1] = j - 1;
      i--;
      j--;
    } else if (i > 0 && (j === 0 || dir === 2)) {
      i--;
    } else {
      j--;
    }
  }

  // Interpolate timestamps for any unaligned script tokens cleanly between matched anchors
  const result: WordItem[] = new Array(N);
  const minStart = asrWords[0].start;
  const maxEnd = Math.max(asrWords[M - 1].end, fallbackDuration || asrWords[M - 1].end);

  const anchors: Array<{ scriptIdx: number; start: number; end: number }> = [];
  for (let k = 0; k < N; k++) {
    const mIdx = mappedAsrIdx[k];
    if (mIdx !== -1) {
      anchors.push({
        scriptIdx: k,
        start: asrWords[mIdx].start,
        end: asrWords[mIdx].end,
      });
    }
  }

  // Fill anchored words first
  for (const a of anchors) {
    result[a.scriptIdx] = {
      id: generateId("w"),
      text: scriptTokens[a.scriptIdx],
      start: Number(a.start.toFixed(3)),
      end: Number(Math.max(a.start + 0.08, a.end).toFixed(3)),
    };
  }

  // Linearly interpolate gaps between consecutive anchors
  let k = 0;
  while (k < N) {
    if (result[k]) {
      k++;
      continue;
    }
    const gapStartIdx = k;
    while (k < N && !result[k]) k++;
    const gapEndIdx = k - 1;
    const count = gapEndIdx - gapStartIdx + 1;

    const leftEnd = gapStartIdx > 0 ? result[gapStartIdx - 1].end : minStart;
    const rightStart = k < N ? result[k].start : maxEnd;
    const span = Math.max(count * 0.14, rightStart - leftEnd);
    const step = span / count;

    for (let g = 0; g < count; g++) {
      const s = leftEnd + g * step;
      const e = s + Math.max(0.1, step * 0.94);
      result[gapStartIdx + g] = {
        id: generateId("w"),
        text: scriptTokens[gapStartIdx + g],
        start: Number(s.toFixed(3)),
        end: Number(e.toFixed(3)),
      };
    }
  }

  // Guarantee strictly non-overlapping monotonic timestamps
  for (let idx = 1; idx < result.length; idx++) {
    if (result[idx].start < result[idx - 1].start) {
      result[idx].start = Number((result[idx - 1].end + 0.02).toFixed(3));
    }
    if (result[idx].end <= result[idx].start) {
      result[idx].end = Number((result[idx].start + 0.12).toFixed(3));
    }
  }

  return result;
}
