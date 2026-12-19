import type { WordItem } from "@/types/studio";

export interface PendingUploadPayload {
  projectId: string;
  file?: Blob;
  fileName?: string;
  presetId?: string;
  autoTranscribe?: boolean;
  demoMode?: boolean;
  initialWords?: WordItem[];
  trimStart?: number;
  trimEnd?: number;
  title?: string;
}

let pending: PendingUploadPayload | null = null;

export function setPendingUpload(payload: PendingUploadPayload) {
  pending = payload;
}

export function consumePendingUpload(): PendingUploadPayload | null {
  const value = pending;
  pending = null;
  return value;
}
