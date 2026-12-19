import type { WordItem } from "@/types/studio";
import { generateId } from "@/lib/utils";

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

export function groupWordsIntoCues(words: WordItem[], wordsPerLine = 4): SubtitleCue[] {
  if (!words.length) return [];
  const cues: SubtitleCue[] = [];
  const chunkSize = Math.max(1, Math.min(8, Math.round(wordsPerLine)));

  let current: WordItem[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = current[current.length - 1];
    const pauseGap = prev ? w.start - prev.end : 0;

    if (current.length > 0 && (current.length >= chunkSize || pauseGap > 0.85)) {
      cues.push({
        start: current[0].start,
        end: Math.max(current[current.length - 1].end, current[0].start + 0.25),
        text: current.map((x) => x.text).join(" "),
      });
      current = [];
    }
    current.push(w);
  }

  if (current.length > 0) {
    cues.push({
      start: current[0].start,
      end: Math.max(current[current.length - 1].end, current[0].start + 0.25),
      text: current.map((x) => x.text).join(" "),
    });
  }

  return cues;
}

function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(Math.min(999, ms)).padStart(3, "0")}`;
}

function formatVttTimestamp(seconds: number): string {
  return formatSrtTimestamp(seconds).replace(",", ".");
}

export function generateSRT(words: WordItem[], wordsPerLine = 4): string {
  const cues = groupWordsIntoCues(words, wordsPerLine);
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(cue.start)} --> ${formatSrtTimestamp(cue.end)}\n${cue.text}\n`
    )
    .join("\n");
}

export function generateVTT(words: WordItem[], wordsPerLine = 4): string {
  const cues = groupWordsIntoCues(words, wordsPerLine);
  const body = cues
    .map(
      (cue) =>
        `${formatVttTimestamp(cue.start)} --> ${formatVttTimestamp(cue.end)}\n${cue.text}\n`
    )
    .join("\n");
  return `WEBVTT\n\n${body}`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseTimestamp(str: string): number {
  const normalized = str.trim().replace(",", ".");
  const parts = normalized.split(":");
  if (parts.length === 3) {
    return parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2]);
  }
  if (parts.length === 2) {
    return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
  }
  return parseFloat(normalized) || 0;
}

/**
 * Parses SRT or VTT subtitle text into word-level WordItem array with interpolated timestamps.
 */
export function parseSubtitlesToWords(raw: string): WordItem[] {
  const cleaned = raw.replace(/\r\n/g, "\n").replace(/^WEBVTT[^\n]*\n+/i, "").trim();
  if (!cleaned) return [];

  const blocks = cleaned.split(/\n{2,}/);
  const words: WordItem[] = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx === -1) continue;

    const [startRaw, endRaw] = lines[timeLineIdx].split("-->");
    const start = parseTimestamp(startRaw);
    const end = Math.max(start + 0.25, parseTimestamp(endRaw.trim().split(/\s+/)[0]));

    const text = lines
      .slice(timeLineIdx + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();

    if (!text) continue;
    const tokens = text.split(/\s+/).filter(Boolean);
    const totalChars = Math.max(1, tokens.reduce((acc, t) => acc + t.length, 0));
    const span = end - start;

    let cursor = start;
    for (const token of tokens) {
      const weight = token.length / totalChars;
      const dur = Math.max(0.08, span * weight);
      words.push({
        id: generateId("w"),
        text: token,
        start: Number(cursor.toFixed(3)),
        end: Number(Math.min(end, cursor + dur).toFixed(3)),
      });
      cursor += dur;
    }
  }

  return words;
}

/**
 * Converts plain pasted transcript text into timed WordItems spread evenly across videoDuration.
 */
export function textToTimedWords(text: string, videoDuration: number): WordItem[] {
  const tokens = text
    .replace(/\r?\n/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (!tokens.length) return [];
  const totalDur = Math.max(tokens.length * 0.35, videoDuration || tokens.length * 0.42);
  const usable = Math.max(1, totalDur - 0.3);
  const startOffset = Math.min(0.15, totalDur * 0.05);
  const weights = tokens.map((t) => Math.max(2, t.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = startOffset;
  return tokens.map((tok, i) => {
    const dur = (weights[i] / totalWeight) * usable;
    const item: WordItem = {
      id: generateId("w"),
      text: tok,
      start: Number(cursor.toFixed(3)),
      end: Number((cursor + dur).toFixed(3)),
    };
    cursor += dur;
    return item;
  });
}
