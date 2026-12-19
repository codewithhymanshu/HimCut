import type { ClipCandidate, WordItem } from "@/types/studio";
import { generateId } from "@/lib/utils";

const HOOK_WORDS = [
  "secret", "mistake", "stop", "never", "how", "why", "truth", "hack", "viral",
  "free", "best", "worst", "money", "paisa", "aaj", "dekho", "kya", "kyun",
  "sirf", "bilkul", "zaroor", "suno", "ruko", "trick", "crazy", "insane",
  "million", "crore", "lakh", "growth", "result", "framework", "system",
];

/**
 * Analyzes word-level transcripts locally to detect and rank the top 3-5
 * high-retention 30-60s viral segments (or proportional clips for shorter uploads).
 */
export function findViralClips(words: WordItem[], totalDuration: number): ClipCandidate[] {
  if (!words.length || totalDuration <= 0) return [];

  const targetLen = totalDuration >= 120 ? 42 : totalDuration >= 60 ? 30 : Math.max(8, Math.min(25, totalDuration * 0.65));
  const minLen = totalDuration >= 90 ? 28 : Math.max(6, targetLen * 0.65);
  const maxLen = totalDuration >= 90 ? 60 : Math.min(totalDuration, targetLen * 1.35);

  const candidates: ClipCandidate[] = [];
  const stepSec = totalDuration >= 180 ? 12 : Math.max(4, totalDuration / 10);

  for (let start = 0; start < Math.max(1, totalDuration - minLen * 0.7); start += stepSec) {
    // Snap start to nearest sentence/pause word boundary
    const startIdx = words.findIndex((w) => w.start >= start);
    if (startIdx === -1) continue;

    let bestStartIdx = startIdx;
    for (let i = startIdx; i < Math.min(words.length, startIdx + 6); i++) {
      if (i === 0 || words[i].start - words[i - 1].end > 0.35 || /[.!?]$/.test(words[i - 1].text)) {
        bestStartIdx = i;
        break;
      }
    }

    const clipStart = words[bestStartIdx].start;
    const rawEnd = Math.min(totalDuration, clipStart + targetLen);
    let endIdx = bestStartIdx;

    for (let i = bestStartIdx; i < words.length; i++) {
      const dur = words[i].end - clipStart;
      if (dur <= maxLen) {
        endIdx = i;
        if (dur >= minLen && (/[.!?]$/.test(words[i].text) || (words[i + 1] && words[i + 1].start - words[i].end > 0.45))) {
          break;
        }
        if (words[i].end >= rawEnd && dur >= minLen) {
          break;
        }
      } else {
        break;
      }
    }

    const slice = words.slice(bestStartIdx, endIdx + 1);
    if (slice.length < 4) continue;

    const clipEnd = Math.min(totalDuration, slice[slice.length - 1].end + 0.25);
    const clipDur = clipEnd - clipStart;
    if (clipDur < 4) continue;

    // Score segment
    const wordsPerSec = slice.length / clipDur;
    const hookHits = slice.filter((w) =>
      HOOK_WORDS.includes(w.text.toLowerCase().replace(/[^a-z]/g, ""))
    ).length;
    const openingHook = slice.slice(0, 8).some((w) =>
      HOOK_WORDS.includes(w.text.toLowerCase().replace(/[^a-z]/g, ""))
    );
    const hasNumbers = slice.some((w) => /\d/.test(w.text));
    const hasQuestions = slice.some((w) => w.text.includes("?"));

    let score = 62;
    score += Math.min(18, wordsPerSec * 5.2);
    score += Math.min(14, hookHits * 3.5);
    if (openingHook) score += 8;
    if (hasNumbers) score += 5;
    if (hasQuestions) score += 4;
    score = Math.min(99, Math.round(score));

    const reasons: string[] = [];
    if (openingHook) reasons.push("Strong opening hook");
    if (wordsPerSec >= 2.2) reasons.push("High speech pacing");
    if (hasNumbers) reasons.push("Specific number/stat");
    if (hasQuestions) reasons.push("Curiosity question");
    if (reasons.length === 0) reasons.push("Clean pause boundaries");

    const preview = slice.slice(0, 8).map((w) => w.text).join(" ");
    const trimmedWords: WordItem[] = slice.map((w) => ({
      ...w,
      start: Number((w.start - clipStart).toFixed(3)),
      end: Number((w.end - clipStart).toFixed(3)),
    }));

    candidates.push({
      id: generateId("clip"),
      title: preview.length > 42 ? `${preview.slice(0, 42)}…` : preview,
      hookText: slice.slice(0, 14).map((w) => w.text).join(" "),
      start: Number(clipStart.toFixed(2)),
      end: Number(clipEnd.toFixed(2)),
      duration: Number(clipDur.toFixed(2)),
      score,
      reasons,
      words: trimmedWords,
    });
  }

  // Deduplicate overlapping segments keeping highest score
  candidates.sort((a, b) => b.score - a.score);
  const picked: ClipCandidate[] = [];
  for (const cand of candidates) {
    const overlaps = picked.some(
      (p) => Math.min(p.end, cand.end) - Math.max(p.start, cand.start) > Math.min(p.duration, cand.duration) * 0.45
    );
    if (!overlaps) {
      picked.push(cand);
    }
    if (picked.length >= 5) break;
  }

  return picked;
}
