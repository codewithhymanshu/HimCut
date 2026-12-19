import { NextRequest, NextResponse } from "next/server";
import { transliterateToHinglish } from "@/lib/hinglishTransliterator";
import { cleanTranscriptWords } from "@/lib/transcriptCleaner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const activeEngine = hasGroq
    ? "Whisper Large-v3 HD"
    : hasGemini
      ? "Gemini Audio"
      : "Local Offline AI";

  return NextResponse.json({
    available: hasGroq || hasGemini,
    activeEngine,
    providers: {
      groq: hasGroq,
      gemini: hasGemini,
    },
  });
}

interface CloudWord {
  id: string;
  text: string;
  start: number;
  end: number;
}

function parseAnyTimestamp(val: unknown, fallback: number): number {
  if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, val);
  if (typeof val === "string") {
    const clean = val.trim().replace(/s$/i, "").replace(",", ".");
    if (clean.includes(":")) {
      const parts = clean.split(":").map((p) => parseFloat(p) || 0);
      if (parts.length === 3) return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
      if (parts.length === 2) return Math.max(0, parts[0] * 60 + parts[1]);
    }
    const n = parseFloat(clean);
    if (Number.isFinite(n)) return Math.max(0, n);
  }
  return Math.max(0, fallback);
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = (raw || "").trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(unfenced) as Record<string, unknown>;
  } catch {
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error("Model returned invalid JSON");
  }
}

async function polishHinglishWithLlama(
  words: CloudWord[],
  groqKey: string,
  keywords?: string
): Promise<CloudWord[]> {
  if (!words.length) return words;
  const hasNonLatin = words.some((w) => /[\u0900-\u097F\u0600-\u06FF]/.test(w.text));
  if (!hasNonLatin) return words;

  const compact = words.map((w) => ({ id: w.id, text: w.text, start: w.start, end: w.end }));
  const hintLine = keywords?.trim()
    ? `Preserve these exact spellings/names/brands if heard: ${keywords.trim()}.`
    : "";

  try {
    const llmRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a Hindi/Urdu-to-modern-Roman-Hinglish transliterator for viral Reels captions. " +
              "Convert every item's `text` from Devanagari/Urdu into clean, natural Roman Hinglish " +
              '(example: "तुझको"->"tujhko", "इतना"->"itna", "बता"->"bata", "दूँ"->"doon", "चाहूँ"->"chahu", "मैं"->"main"). ' +
              "Keep English words in normal English spelling. " +
              'CRITICAL: Return JSON {"words":[{"id":"...","text":"...","start":0,"end":0}]} ' +
              "with the EXACT same array length, order, `id`, `start`, and `end` values untouched. Do NOT merge or split words. " +
              hintLine,
          },
          { role: "user", content: JSON.stringify({ words: compact }) },
        ],
      }),
    });

    if (!llmRes.ok) throw new Error(`Llama API ${llmRes.status}`);
    const llmJson = await llmRes.json();
    const rawContent = llmJson?.choices?.[0]?.message?.content ?? "{}";
    const parsed = extractJsonObject(rawContent) as {
      words?: Array<{ id?: string; text?: string }>;
    };
    const outArr = Array.isArray(parsed.words) ? parsed.words : [];
    if (outArr.length !== words.length) {
      throw new Error("Length mismatch");
    }

    return words.map((orig, idx) => {
      const candidate = String(outArr[idx]?.text ?? "").trim();
      const safeText = candidate
        ? /[\u0900-\u097F]/.test(candidate)
          ? transliterateToHinglish(candidate)
          : candidate
        : transliterateToHinglish(orig.text);
      return { id: orig.id, text: safeText, start: orig.start, end: orig.end };
    });
  } catch {
    return words.map((w) => ({ ...w, text: transliterateToHinglish(w.text) }));
  }
}

async function runGeminiAudio(
  audioFile: Blob,
  geminiKey: string,
  language: string,
  keywords?: string
): Promise<{ text: string; words: CloudWord[]; engineLabel: string }> {
  const bytes = Buffer.from(await audioFile.arrayBuffer());
  const base64Audio = bytes.toString("base64");
  const mimeType = audioFile.type && audioFile.type.startsWith("audio/") ? audioFile.type : "audio/wav";
  const hint = keywords?.trim() ? `Hint words/names/lyrics vocabulary: ${keywords.trim()}.` : "";

  const scriptInstruction =
    language === "hinglish"
      ? 'Write EVERY spoken or sung word in natural modern Roman Hinglish (Latin script, e.g. "tujhko", "itna", "bata", "doon", "aaj", "hum", "dekhenge"). Keep English words as English. Do NOT output Devanagari.'
      : language === "hi"
        ? "Write EVERY spoken or sung word accurately in Hindi Devanagari script."
        : language === "auto"
          ? "Detect the language/script automatically and write every word accurately."
          : `Write EVERY spoken or sung word accurately in language code "${language}".`;

  const prompt =
    "You are an elite audio transcription & Hindi/Hinglish singing lyric specialist. " +
    "Listen to the EXACT audio word-for-word, even over background music, guitar, reverb, or soft singing. " +
    "Do NOT guess, summarize, or invent words during silence/instrumental sections. " +
    "Return exact float timestamps in seconds (e.g. 0.42, 0.85) for every single word. " +
    `${scriptInstruction} ${hint} ` +
    'Return ONLY valid JSON: {"words":[{"text":"word","start":0.12,"end":0.45}]}. If truly silent, return {"words":[]}.';

  const modelsToTry = [
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.1-flash-lite",
  ];
  let lastError = "Gemini audio request failed.";

  for (const modelName of modelsToTry) {
    const body: Record<string, unknown> = {
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64Audio } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    };

    const gemRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(45000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );

    if (!gemRes.ok) {
      const errText = await gemRes.text();
      lastError = `Gemini ${modelName} (${gemRes.status}): ${errText.slice(0, 260)}`;
      if (gemRes.status === 404 || gemRes.status === 429 || gemRes.status === 503) continue;
      throw new Error(lastError);
    }

    const gemData = await gemRes.json();
    const parts: Array<{ text?: string }> = gemData?.candidates?.[0]?.content?.parts ?? [];
    const textOut = parts.map((p) => p.text || "").join("").trim() || "{}";
    const parsed = extractJsonObject(textOut) as {
      words?: Array<{ text?: string; word?: string; start?: unknown; end?: unknown }>;
    };
    const rawList = Array.isArray(parsed.words) ? parsed.words : [];

    let cursor = 0;
    const mapped: CloudWord[] = rawList
      .map((w, i) => {
        const rawText = String(w.text ?? w.word ?? "").trim();
        if (!rawText) return null;
        const s = parseAnyTimestamp(w.start, cursor);
        const e = Math.max(s + 0.08, parseAnyTimestamp(w.end, s + 0.28));
        cursor = e;
        return {
          id: `gw_${i + 1}`,
          text: language === "hinglish" ? transliterateToHinglish(rawText) : rawText,
          start: Number(s.toFixed(3)),
          end: Number(e.toFixed(3)),
        };
      })
      .filter((x): x is CloudWord => Boolean(x));

    // Do NOT pass samples16k RMS filter for cloud results so slight timestamp offsets never drop real words!
    const cleaned = cleanTranscriptWords(mapped);
    return {
      text: cleaned.map((w) => w.text).join(" "),
      words: cleaned,
      engineLabel: "Gemini Audio",
    };
  }

  throw new Error(lastError);
}

async function runGroqWhisper(
  audioFile: Blob,
  groqKey: string,
  language: string,
  keywords?: string
): Promise<{ text: string; words: CloudWord[]; engineLabel: string }> {
  const upstream = new FormData();
  upstream.append("file", audioFile, "audio.wav");
  upstream.append("model", "whisper-large-v3");
  upstream.append("response_format", "verbose_json");
  upstream.append("timestamp_granularities[]", "word");
  upstream.append("timestamp_granularities[]", "segment");
  upstream.append("temperature", "0");

  if (language !== "auto") {
    upstream.append("language", language === "hinglish" ? "hi" : language);
  }

  const hinglishPrompt =
    language === "hinglish"
      ? `Accurate Hindi and English speech or song lyrics transcription.${keywords ? ` Vocabulary: ${keywords}` : ""}`
      : keywords || "";
  if (hinglishPrompt.trim()) {
    upstream.append("prompt", hinglishPrompt.trim());
  }

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${groqKey}` },
    body: upstream,
  });

  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Groq Whisper (${res.status}): ${msg.slice(0, 260)}`);
  }

  const data = await res.json();
  const rawWords: Array<{ word: string; start: number; end: number }> = Array.isArray(data.words)
    ? data.words
    : [];

  let words: CloudWord[] = rawWords.map((w, idx) => ({
    id: `cw_${idx + 1}`,
    text: String(w.word || "").trim(),
    start: Number(Math.max(0, w.start || 0).toFixed(3)),
    end: Number(Math.max((w.start || 0) + 0.08, w.end || 0.12).toFixed(3)),
  }));

  if (words.length === 0 && Array.isArray(data.segments)) {
    let counter = 0;
    for (const seg of data.segments as Array<{ text?: string; start?: number; end?: number }>) {
      const toks = String(seg.text || "").trim().split(/\s+/).filter(Boolean);
      if (!toks.length) continue;
      const s0 = Number(seg.start || 0);
      const s1 = Math.max(s0 + 0.25, Number(seg.end || s0 + toks.length * 0.35));
      const step = (s1 - s0) / toks.length;
      toks.forEach((tok, i) => {
        words.push({
          id: `cw_${++counter}`,
          text: tok,
          start: Number((s0 + i * step).toFixed(3)),
          end: Number((s0 + (i + 1) * step).toFixed(3)),
        });
      });
    }
  }

  words = cleanTranscriptWords(words);
  if (language === "hinglish" && words.length > 0) {
    words = await polishHinglishWithLlama(words, groqKey, keywords);
  }

  return {
    text: words.map((w) => w.text).join(" "),
    words,
    engineLabel: "Whisper Large-v3 HD",
  };
}

export async function POST(request: NextRequest) {
  const groqKey =
    request.headers.get("x-groq-key")?.trim() || process.env.GROQ_API_KEY?.trim();
  const geminiKey =
    request.headers.get("x-gemini-key")?.trim() || process.env.GEMINI_API_KEY?.trim();

  if (!groqKey && !geminiKey) {
    return NextResponse.json(
      {
        error:
          "No API key loaded. Add GROQ_API_KEY or GEMINI_API_KEY to .env.local (not .env.example) and restart the server, or paste a key in the Studio drawer.",
        cloudAvailable: false,
      },
      { status: 400 }
    );
  }

  try {
    const formData = await request.formData();
    const audioFile = formData.get("file");
    const language = String(formData.get("language") || "hinglish");
    const mode = String(formData.get("mode") || "auto");
    const keywords = String(formData.get("keywords") || "").trim();

    if (!(audioFile instanceof Blob)) {
      return NextResponse.json({ error: "Missing audio file." }, { status: 400 });
    }

    // Prefer Gemini when user picks Singing/Music mode OR when only Gemini key exists
    if ((mode === "music" && geminiKey) || (!groqKey && geminiKey)) {
      try {
        const result = await runGeminiAudio(audioFile, geminiKey, language, keywords);
        return NextResponse.json({ provider: "gemini", ...result });
      } catch (gemErr) {
        if (groqKey) {
          const fallback = await runGroqWhisper(audioFile, groqKey, language, keywords);
          return NextResponse.json({ provider: "groq", ...fallback });
        }
        throw gemErr;
      }
    }

    // Primary: Groq Whisper Large-v3 (+ automatic failover to Gemini if both keys exist!)
    try {
      const result = await runGroqWhisper(audioFile, groqKey!, language, keywords);
      return NextResponse.json({ provider: "groq", ...result });
    } catch (groqErr) {
      if (geminiKey) {
        const fallback = await runGeminiAudio(audioFile, geminiKey, language, keywords);
        return NextResponse.json({ provider: "gemini", ...fallback });
      }
      throw groqErr;
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cloud transcription failed." },
      { status: 502 }
    );
  }
}
