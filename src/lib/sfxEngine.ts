import type { SfxType, WordItem } from "@/types/studio";

export const SFX_OPTIONS: { id: SfxType; label: string; description: string }[] = [
  { id: "pop", label: "Pop", description: "Crisp kinetic word pop" },
  { id: "whoosh", label: "Whoosh", description: "Airy scene/line sweep" },
  { id: "ding", label: "Ding", description: "Bright harmonic highlight ping" },
  { id: "click", label: "Camera Click", description: "Mechanical shutter snap" },
  { id: "subdrop", label: "Sub Drop", description: "Deep cinematic bass hit" },
  { id: "swish", label: "Swish", description: "Fast high-frequency whip" },
  { id: "tick", label: "Tick", description: "Subtle clock/typewriter tick" },
];

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function createNoiseBuffer(ctx: BaseAudioContext, duration: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Schedules a procedurally synthesized SFX onto any AudioContext or OfflineAudioContext.
 * Zero external audio URLs required!
 */
export function scheduleSfxOnContext(
  ctx: BaseAudioContext,
  destination: AudioNode,
  type: SfxType,
  startTime: number,
  volume = 0.7
) {
  const v = Math.max(0.01, Math.min(1, volume));
  const t = Math.max(0, startTime);

  switch (type) {
    case "pop": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.085);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.45 * v, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.11);
      break;
    }

    case "whoosh": {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.36);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.setValueAtTime(1.8, t);
      filter.frequency.setValueAtTime(280, t);
      filter.frequency.exponentialRampToValueAtTime(2800, t + 0.15);
      filter.frequency.exponentialRampToValueAtTime(420, t + 0.34);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.38 * v, t + 0.13);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(destination);
      src.start(t);
      src.stop(t + 0.36);
      break;
    }

    case "ding": {
      const freqs = [1318.5, 2637.0];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        const amp = (idx === 0 ? 0.3 : 0.12) * v;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(amp, t + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 0.65 : 0.32));
        osc.connect(gain);
        gain.connect(destination);
        osc.start(t);
        osc.stop(t + 0.68);
      });
      break;
    }

    case "click": {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.045);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(1800, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5 * v, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(destination);
      src.start(t);
      src.stop(t + 0.045);

      // Subtle mechanical body
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(980, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.025);
      og.gain.setValueAtTime(0.28 * v, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      osc.connect(og);
      og.connect(destination);
      osc.start(t);
      osc.stop(t + 0.035);
      break;
    }

    case "subdrop": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.55);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.6 * v, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);

      osc.connect(gain);
      gain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.65);
      break;
    }

    case "swish": {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.16);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.setValueAtTime(3.2, t);
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(4200, t + 0.13);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.35 * v, t + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(destination);
      src.start(t);
      src.stop(t + 0.16);
      break;
    }

    case "tick": {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(1800, t);
      osc.frequency.exponentialRampToValueAtTime(600, t + 0.018);

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2200, t);

      gain.gain.setValueAtTime(0.24 * v, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

      osc.connect(bp);
      bp.connect(gain);
      gain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.025);
      break;
    }
  }
}

export function playSfxPreview(type: SfxType, volume = 0.7) {
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleSfxOnContext(ctx, ctx.destination, type, ctx.currentTime + 0.005, volume);
}

const HOOK_KEYWORDS = new Set([
  "secret",
  "stop",
  "free",
  "viral",
  "hack",
  "hacks",
  "mistake",
  "truth",
  "never",
  "always",
  "best",
  "worst",
  "zero",
  "unlimited",
  "instant",
  "crazy",
  "insane",
  "now",
  "watch",
  "look",
  "aaj",
  "dekh",
  "dekho",
  "dekhenge",
  "sacch",
  "kamaal",
  "dhamakedar",
  "khatarnak",
  "zaroor",
  "sirf",
  "bilkul",
  "ruko",
  "suno",
  "shuru",
  "paisa",
  "paise",
]);

/**
 * Automatically attaches crisp word-synced SFX to hooks, numbers, emphasized words, and major line transitions.
 */
export function assignAutoSfx(words: WordItem[], wordsPerLine = 3): WordItem[] {
  let lastSfxTime = -999;
  return words.map((word, idx) => {
    const clean = word.text.toLowerCase().replace(/[^a-z0-9]/g, "");
    const gapFromPrev = idx > 0 ? word.start - words[idx - 1].end : 0;
    const isLineStart = idx > 0 && (idx % Math.max(1, wordsPerLine) === 0 || gapFromPrev > 0.75);

    let sfx: SfxType | null = null;
    let emphasized = word.emphasized ?? false;

    if (idx === 0) {
      sfx = "whoosh";
      emphasized = true;
    } else if (word.start - lastSfxTime >= 0.9) {
      if (/\d/.test(clean)) {
        sfx = "ding";
        emphasized = true;
      } else if (HOOK_KEYWORDS.has(clean)) {
        sfx = word.emphasized ? "subdrop" : "pop";
        emphasized = true;
      } else if (word.emphasized) {
        sfx = "pop";
      } else if (isLineStart && gapFromPrev > 0.65) {
        sfx = "swish";
      } else if (idx === words.length - 1) {
        sfx = "click";
      }
    }

    if (sfx) {
      lastSfxTime = word.start;
    }

    return { ...word, sfx, emphasized };
  });
}
