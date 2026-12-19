import type { WordItem } from "@/types/studio";
import { assignAutoSfx } from "@/lib/sfxEngine";

export const DEMO_HINGLISH_WORDS: WordItem[] = assignAutoSfx(
  [
    { id: "dm_1", text: "Aaj", start: 0.25, end: 0.55, emphasized: true },
    { id: "dm_2", text: "hum", start: 0.58, end: 0.85 },
    { id: "dm_3", text: "dekhenge", start: 0.88, end: 1.45, emphasized: true },
    { id: "dm_4", text: "HimCut", start: 1.52, end: 2.02, emphasized: true, highlightColor: "#22D3EE" },
    { id: "dm_5", text: "mein", start: 2.05, end: 2.32 },
    { id: "dm_6", text: "viral", start: 2.35, end: 2.75, emphasized: true, emoji: "🔥" },
    { id: "dm_7", text: "Hinglish", start: 2.8, end: 3.3 },
    { id: "dm_8", text: "captions", start: 3.33, end: 3.88 },
    { id: "dm_9", text: "sirf", start: 3.95, end: 4.25 },
    { id: "dm_10", text: "10", start: 4.28, end: 4.62, emphasized: true, highlightColor: "#A855F7" },
    { id: "dm_11", text: "seconds", start: 4.65, end: 5.15 },
    { id: "dm_12", text: "mein", start: 5.18, end: 5.45 },
    { id: "dm_13", text: "kaise", start: 5.5, end: 5.88 },
    { id: "dm_14", text: "banate", start: 5.9, end: 6.36 },
    { id: "dm_15", text: "hain.", start: 6.38, end: 6.72 },
    { id: "dm_16", text: "Zero", start: 6.85, end: 7.22, emphasized: true, highlightColor: "#4ADE80" },
    { id: "dm_17", text: "login,", start: 7.25, end: 7.72 },
    { id: "dm_18", text: "zero", start: 7.76, end: 8.12, emphasized: true },
    { id: "dm_19", text: "watermark,", start: 8.15, end: 8.85, emphasized: true },
    { id: "dm_20", text: "bilkul", start: 8.92, end: 9.35 },
    { id: "dm_21", text: "free", start: 9.38, end: 9.75, emphasized: true, emoji: "⚡" },
    { id: "dm_22", text: "4K", start: 9.8, end: 10.22, emphasized: true, highlightColor: "#FACC15" },
    { id: "dm_23", text: "export!", start: 10.25, end: 10.85, emphasized: true },
  ],
  3
);

export const DEMO_DURATION_SEC = 11.2;

/**
 * Generates a real playable 9:16 WebM demo clip inside the browser with a smooth
 * cosmic studio backdrop, animated subtle talking-head silhouette, and rhythmic audio bed
 * so every single feature (playback, timeline waveform, captions, relight, export) works instantly.
 */
export async function generateDemoVideoBlob(durationSec = DEMO_DURATION_SEC): Promise<{
  blob: Blob;
  thumbnailDataUrl: string;
}> {
  const width = 540;
  const height = 960;
  const fps = 30;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const drawFrame = (t: number) => {
    // Rich cosmic studio background
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, "#070916");
    bg.addColorStop(0.5, "#11102a");
    bg.addColorStop(1, "#050712");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Animated nebula key lights
    const orb1X = width * (0.28 + Math.sin(t * 0.6) * 0.09);
    const orb1Y = height * (0.24 + Math.cos(t * 0.45) * 0.05);
    const g1 = ctx.createRadialGradient(orb1X, orb1Y, 12, orb1X, orb1Y, 320);
    g1.addColorStop(0, "rgba(6, 182, 212, 0.48)");
    g1.addColorStop(1, "rgba(6, 182, 212, 0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const orb2X = width * (0.76 + Math.cos(t * 0.55) * 0.08);
    const orb2Y = height * (0.36 + Math.sin(t * 0.5) * 0.06);
    const g2 = ctx.createRadialGradient(orb2X, orb2Y, 10, orb2X, orb2Y, 300);
    g2.addColorStop(0, "rgba(124, 58, 237, 0.46)");
    g2.addColorStop(1, "rgba(124, 58, 237, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);

    // Subtle studio floor grid
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 54) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 54) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle glowing studio ring behind speaker
    ctx.save();
    ctx.strokeStyle = "rgba(34,211,238,0.22)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.46, 165 + Math.sin(t * 3) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Animated presenter silhouette (smooth gentle sway)
    const bob = Math.sin(t * 2.4) * 5;
    const sway = Math.sin(t * 1.1) * 7;
    const cx = width * 0.5 + sway;
    const headY = height * 0.42 + bob;

    // Rim backlight halo
    const rim = ctx.createRadialGradient(cx, headY + 40, 30, cx, headY + 40, 210);
    rim.addColorStop(0, "rgba(6,182,212,0.28)");
    rim.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, width, height);

    // Shoulders & hoodie torso
    ctx.save();
    const torsoGrad = ctx.createLinearGradient(cx - 170, headY + 120, cx + 170, height);
    torsoGrad.addColorStop(0, "#1e293b");
    torsoGrad.addColorStop(0.5, "#0f172a");
    torsoGrad.addColorStop(1, "#090d1a");
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 195, height);
    ctx.quadraticCurveTo(cx - 185, headY + 150, cx - 55, headY + 106);
    ctx.lineTo(cx + 55, headY + 106);
    ctx.quadraticCurveTo(cx + 185, headY + 150, cx + 195, height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(34,211,238,0.4)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Neck
    ctx.fillStyle = "#c99778";
    ctx.fillRect(cx - 24, headY + 68, 48, 52);

    // Head
    const skinGrad = ctx.createRadialGradient(cx - 18, headY - 12, 12, cx, headY + 4, 88);
    skinGrad.addColorStop(0, "#eab996");
    skinGrad.addColorStop(0.7, "#c68c69");
    skinGrad.addColorStop(1, "#8d583c");
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(cx, headY + 4, 66, 82, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stylized hair cap
    ctx.fillStyle = "#0f1020";
    ctx.beginPath();
    ctx.ellipse(cx, headY - 40, 70, 48, -0.06, Math.PI, Math.PI * 2);
    ctx.fill();

    // Headphones arc (creator studio vibe)
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, headY - 8, 76, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.fillStyle = "#06b6d4";
    ctx.beginPath();
    ctx.roundRect(cx - 84, headY - 16, 20, 48, 8);
    ctx.roundRect(cx + 64, headY - 16, 20, 48, 8);
    ctx.fill();

    // Subtle animated podcast equalizer bars at top-right corner
    ctx.fillStyle = "rgba(34,211,238,0.6)";
    for (let i = 0; i < 6; i++) {
      const barH = 12 + Math.abs(Math.sin(t * 7 + i * 1.1)) * 28;
      ctx.beginPath();
      ctx.roundRect(width - 96 + i * 11, 64 - barH / 2, 6, barH, 3);
      ctx.fill();
    }

    // Top studio badge (no watermark — part of scene backdrop)
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText("STUDIO DEMO CLIP • 9:16", 28, 68);
    ctx.restore();
  };

  drawFrame(1.6);
  const thumbnailDataUrl = canvas.toDataURL("image/jpeg", 0.8);

  // Record canvas stream + gentle synthesized vocal-cadence audio bed
  const canvasStream = canvas.captureStream(fps);
  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();

  // Gentle warm ambient + rhythmic syllable pulses synced to DEMO_HINGLISH_WORDS
  const startAudioTime = audioCtx.currentTime + 0.05;
  const master = audioCtx.createGain();
  master.gain.value = 0.25;
  master.connect(dest);

  DEMO_HINGLISH_WORDS.forEach((w, idx) => {
    const t0 = startAudioTime + w.start;
    const dur = Math.max(0.12, w.end - w.start);
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = idx % 3 === 0 ? "triangle" : "sine";
    const baseFreq = w.emphasized ? 210 + (idx % 5) * 28 : 165 + (idx % 4) * 20;
    osc.frequency.setValueAtTime(baseFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(w.emphasized ? 0.5 : 0.26, t0 + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  });

  const combined = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : MediaRecorder.isTypeSupported("video/webm")
      ? "video/webm"
      : "";

  const recorder = new MediaRecorder(combined, mimeType ? { mimeType, videoBitsPerSecond: 1_800_000 } : undefined);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise((resolve) => {
    const stopAll = () => {
      combined.getTracks().forEach((tr) => tr.stop());
      audioCtx.close().catch(() => {});
    };

    recorder.onstop = () => {
      stopAll();
      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      resolve({ blob, thumbnailDataUrl });
    };

    recorder.start(250);
    const startMs = performance.now();

    const tick = () => {
      const elapsed = (performance.now() - startMs) / 1000;
      if (elapsed >= durationSec) {
        drawFrame(durationSec);
        if (recorder.state !== "inactive") recorder.stop();
        return;
      }
      drawFrame(elapsed);
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  });
}
