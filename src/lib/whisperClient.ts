"use client";

import type {
  WhisperWorkerRequest,
  WhisperWorkerResponse,
} from "@/workers/whisper.worker";

type Listener = (msg: WhisperWorkerResponse) => void;

// Module-level singleton survives React 19 Strict Mode double-mounts and caches loaded
// Whisper models across /editor <-> /clips navigation!
let sharedWorker: Worker | null = null;
let currentRequestId: string | null = null;
let activeListener: Listener | null = null;
let reqCounter = 0;

function ensureWorker(): Worker {
  if (sharedWorker) return sharedWorker;

  const worker = new Worker(
    new URL("../workers/whisper.worker.ts", import.meta.url),
    { type: "module" }
  );

  worker.onmessage = (ev: MessageEvent<WhisperWorkerResponse>) => {
    const msg = ev.data;
    if (!activeListener) return;
    if (msg.requestId && currentRequestId && msg.requestId !== currentRequestId) {
      return;
    }
    activeListener(msg);
  };

  worker.onerror = (ev) => {
    const detail = ev.message || "Whisper worker failed to start or crashed.";
    activeListener?.({
      type: "error",
      requestId: currentRequestId ?? undefined,
      message: detail,
    });
    // Recreate worker cleanly on next attempt
    try {
      worker.terminate();
    } catch {
      // ignore
    }
    sharedWorker = null;
  };

  worker.onmessageerror = () => {
    activeListener?.({
      type: "error",
      requestId: currentRequestId ?? undefined,
      message: "Audio buffer transfer error between page and Whisper worker.",
    });
  };

  sharedWorker = worker;
  return worker;
}

export function startWhisperTranscription(
  params: {
    audio: Float32Array;
    durationSec: number;
    model: string;
    language: string | null;
  },
  onEvent: Listener
): string {
  const worker = ensureWorker();
  const requestId = `req_${++reqCounter}_${Date.now()}`;
  currentRequestId = requestId;
  activeListener = onEvent;

  const transferable = new Float32Array(params.audio);
  const payload: WhisperWorkerRequest = {
    type: "transcribe",
    requestId,
    audio: transferable,
    durationSec: params.durationSec,
    model: params.model,
    language: params.language,
    task: "transcribe",
  };
  worker.postMessage(payload, [transferable.buffer]);
  return requestId;
}

export function resetWhisperWorker(): void {
  currentRequestId = null;
  activeListener = null;
  if (sharedWorker) {
    try {
      sharedWorker.terminate();
    } catch {
      // ignore
    }
    sharedWorker = null;
  }
}
