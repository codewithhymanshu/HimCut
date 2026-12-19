import Dexie, { type Table } from "dexie";
import type {
  CustomDepthPresetRecord,
  DepthStudioConfig,
  ProjectRecord,
  VideoBlobRecord,
} from "@/types/studio";
import { getPresetById } from "@/lib/captionPresets";
import { getDepthTemplateById } from "@/lib/depthTemplates";
import { generateId } from "@/lib/utils";
import type { AspectRatioKey, SupportedLanguageCode } from "@/lib/config";

class HimCutDatabase extends Dexie {
  projects!: Table<ProjectRecord, string>;
  videos!: Table<VideoBlobRecord, string>;
  customPresets!: Table<CustomDepthPresetRecord, string>;

  constructor() {
    super("himcut_local_vault");
    this.version(1).stores({
      projects: "id, updatedAt, createdAt, title",
      videos: "projectId, updatedAt",
    });
    this.version(2).stores({
      projects: "id, updatedAt, createdAt, title",
      videos: "projectId, updatedAt",
      customPresets: "id, createdAt, name",
    });
  }
}

export function createDefaultDepthStudioConfig(
  templateId: DepthStudioConfig["templateId"] = "crimson-depth-editorial",
  active = false
): DepthStudioConfig {
  const tmpl = getDepthTemplateById(templateId);
  return {
    active,
    templateId: tmpl.id,
    behindHeadScale: 1.0,
    yOffsetPct: 0,
    extrudeDepth: tmpl.defaultExtrudeDepth,
    orbitRadius: tmpl.defaultOrbitRadius,
    primaryColor: tmpl.primaryColor,
    contrastColor: tmpl.contrastColor,
    rhythmSeed: 0,
    segmentLayouts: {},
  };
}

export async function saveCustomDepthPreset(preset: CustomDepthPresetRecord): Promise<void> {
  if (typeof window === "undefined") return;
  await getDb().customPresets.put(preset);
}

export async function listCustomDepthPresets(): Promise<CustomDepthPresetRecord[]> {
  if (typeof window === "undefined") return [];
  return getDb().customPresets.orderBy("createdAt").reverse().toArray();
}

export async function deleteCustomDepthPreset(id: string): Promise<void> {
  if (typeof window === "undefined") return;
  await getDb().customPresets.delete(id);
}

let dbInstance: HimCutDatabase | null = null;

export function getDb(): HimCutDatabase {
  if (!dbInstance) {
    dbInstance = new HimCutDatabase();
  }
  return dbInstance;
}

export function createEmptyProject(overrides?: Partial<ProjectRecord>): ProjectRecord {
  const preset = getPresetById(overrides?.presetId ?? "liquid-gold-3d");
  const now = Date.now();
  return {
    id: generateId("proj"),
    title: "Untitled HimCut Reel",
    createdAt: now,
    updatedAt: now,
    duration: 0,
    aspectRatio: "9:16" as AspectRatioKey,
    language: "hinglish" as SupportedLanguageCode,
    presetId: preset.id,
    words: [],
    style: { ...preset.style },
    depthMask: {
      enabled: Boolean(preset.defaultDepthBehind),
      feather: 3,
      threshold: 0.52,
      layerOrder: preset.defaultDepthBehind ? "behind" : "front",
      temporalSmoothing: 0.5,
      edgeRefinement: 82,
      autoPosition: Boolean(preset.defaultDepthBehind),
      depthShadow: 68,
      rimLightEnabled: Boolean(preset.defaultDepthBehind),
      rimLightColor: "#06B6D4",
      rimLightIntensity: 42,
      showMaskPreview: false,
    },
    depthStudio: createDefaultDepthStudioConfig("crimson-depth-editorial", false),
    audio: {
      voiceEnhancerEnabled: false,
      voiceEnhancerStrength: 70,
      sfxVolume: 72,
      masterVolume: 100,
    },
    relight: {
      presetId: "none",
      exposure: 0,
      contrast: 100,
      saturation: 100,
      warmth: 0,
      vignette: 0,
    },
    crop: {
      mode: "cover",
      offsetX: 0,
      offsetY: 0,
      zoom: 1,
    },
    hasVideoBlob: false,
    ...overrides,
  };
}

export async function saveProject(project: ProjectRecord): Promise<void> {
  if (typeof window === "undefined") return;
  const db = getDb();
  await db.projects.put({ ...project, updatedAt: Date.now() });
}

export async function saveProjectVideo(projectId: string, file: Blob, name: string): Promise<void> {
  if (typeof window === "undefined") return;
  const db = getDb();
  await db.videos.put({
    projectId,
    blob: file,
    name,
    type: file.type || "video/mp4",
    size: file.size,
    updatedAt: Date.now(),
  });
}

export async function getProject(projectId: string): Promise<ProjectRecord | undefined> {
  if (typeof window === "undefined") return undefined;
  return getDb().projects.get(projectId);
}

export async function getProjectVideo(projectId: string): Promise<VideoBlobRecord | undefined> {
  if (typeof window === "undefined") return undefined;
  return getDb().videos.get(projectId);
}

export async function listProjects(): Promise<ProjectRecord[]> {
  if (typeof window === "undefined") return [];
  return getDb().projects.orderBy("updatedAt").reverse().toArray();
}

export async function deleteProject(projectId: string): Promise<void> {
  if (typeof window === "undefined") return;
  const db = getDb();
  await db.transaction("rw", db.projects, db.videos, async () => {
    await db.projects.delete(projectId);
    await db.videos.delete(projectId);
  });
}

export async function duplicateProject(projectId: string): Promise<ProjectRecord | null> {
  if (typeof window === "undefined") return null;
  const db = getDb();
  const original = await db.projects.get(projectId);
  if (!original) return null;

  const newId = generateId("proj");
  const now = Date.now();
  const copy: ProjectRecord = {
    ...original,
    id: newId,
    title: `${original.title} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };

  await db.projects.put(copy);
  const video = await db.videos.get(projectId);
  if (video) {
    await db.videos.put({ ...video, projectId: newId, updatedAt: now });
  }
  return copy;
}

export async function estimateStorageUsage(): Promise<{ used: number; quota: number; videoTotalBytes: number }> {
  if (typeof window === "undefined") return { used: 0, quota: 0, videoTotalBytes: 0 };
  const videos = await getDb().videos.toArray();
  const videoTotalBytes = videos.reduce((acc, v) => acc + (v.size || 0), 0);

  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        used: est.usage ?? videoTotalBytes,
        quota: est.quota ?? Math.max(videoTotalBytes * 4, 512 * 1024 * 1024),
        videoTotalBytes,
      };
    } catch {
      // Fallback below
    }
  }
  return {
    used: videoTotalBytes,
    quota: 1024 * 1024 * 1024,
    videoTotalBytes,
  };
}
