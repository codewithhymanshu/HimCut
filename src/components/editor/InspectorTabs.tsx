"use client";

import React, { useEffect, useState } from "react";
import {
  Box,
  LayoutGrid,
  Palette,
  Layers,
  AudioLines,
  Sun,
  Sparkles,
  Volume2,
  Trash2,
  Shuffle,
  BookmarkPlus,
} from "lucide-react";
import {
  CAPTION_PRESETS,
  GOOGLE_FONT_OPTIONS,
  PRESET_CATEGORIES,
} from "@/lib/captionPresets";
import { DEPTH_TEMPLATES } from "@/lib/depthTemplates";
import { ensureDepthFontsLoaded } from "@/lib/depth3DEngine";
import {
  deleteCustomDepthPreset,
  listCustomDepthPresets,
  saveCustomDepthPreset,
} from "@/lib/localDb";
import { RELIGHT_PRESETS } from "@/lib/relightPresets";
import { SFX_OPTIONS, playSfxPreview } from "@/lib/sfxEngine";
import { loadGoogleFont } from "@/lib/fontLoader";
import { useEditorStore } from "@/store/useEditorStore";
import {
  StudioSlider,
  StudioSwitch,
  StudioTabs,
  StudioTabsList,
  StudioTabsTrigger,
  StudioTabsContent,
} from "@/components/ui/primitives";
import { cn, generateId } from "@/lib/utils";
import type {
  AnimationMode,
  CaptionLayoutMode,
  CustomDepthPresetRecord,
  PresetCategory,
  TextCaseMode,
} from "@/types/studio";
import { getLatestSubjectBounds } from "@/lib/depthMasker";

interface InspectorTabsProps {
  depthStatus: string;
}

function ControlRow({
  label,
  valueLabel,
  children,
}: {
  label: string;
  valueLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-300">{label}</span>
        {valueLabel && (
          <span className="font-mono text-[10px] text-cyan-300">{valueLabel}</span>
        )}
      </div>
      {children}
    </div>
  );
}

export function InspectorTabs({ depthStatus }: InspectorTabsProps) {
  const activeTab = useEditorStore((s) => s.activeInspectorTab);
  const setActiveTab = useEditorStore((s) => s.setActiveInspectorTab);

  const presetId = useEditorStore((s) => s.presetId);
  const applyPreset = useEditorStore((s) => s.applyPreset);

  const style = useEditorStore((s) => s.style);
  const updateStyle = useEditorStore((s) => s.updateStyle);

  const depthMask = useEditorStore((s) => s.depthMask);
  const updateDepthMask = useEditorStore((s) => s.updateDepthMask);
  const depthStudio = useEditorStore((s) => s.depthStudio);
  const selectDepthTemplate = useEditorStore((s) => s.selectDepthTemplate);
  const updateDepthStudio = useEditorStore((s) => s.updateDepthStudio);
  const shuffleDepthRhythm = useEditorStore((s) => s.shuffleDepthRhythm);
  const applyCustomDepthPreset = useEditorStore((s) => s.applyCustomDepthPreset);

  const audio = useEditorStore((s) => s.audio);
  const updateAudio = useEditorStore((s) => s.updateAudio);
  const applyAutoSfx = useEditorStore((s) => s.applyAutoSfx);
  const clearAllSfx = useEditorStore((s) => s.clearAllSfx);
  const words = useEditorStore((s) => s.words);

  const relight = useEditorStore((s) => s.relight);
  const updateRelight = useEditorStore((s) => s.updateRelight);
  const crop = useEditorStore((s) => s.crop);
  const updateCrop = useEditorStore((s) => s.updateCrop);

  const [presetCat, setPresetCat] = useState<PresetCategory>("3d-depth");
  const [customPresets, setCustomPresets] = useState<CustomDepthPresetRecord[]>([]);
  const [customName, setCustomName] = useState("");
  const [savePresetMsg, setSavePresetMsg] = useState<string | null>(null);

  useEffect(() => {
    ensureDepthFontsLoaded();
    listCustomDepthPresets()
      .then(setCustomPresets)
      .catch(() => {});
  }, []);

  const handleSaveCustomPreset = async () => {
    const label = customName.trim() || `My 3D Look ${customPresets.length + 1}`;
    const record: CustomDepthPresetRecord = {
      id: generateId("cpreset"),
      name: label,
      createdAt: Date.now(),
      config: { ...depthStudio },
      mask: { ...depthMask },
    };
    await saveCustomDepthPreset(record).catch(() => {});
    const updated = await listCustomDepthPresets().catch(() => [record, ...customPresets]);
    setCustomPresets(updated);
    setCustomName("");
    setSavePresetMsg(`Saved “${label}” locally!`);
    setTimeout(() => setSavePresetMsg(null), 2400);
  };

  const handleDeleteCustomPreset = async (id: string) => {
    await deleteCustomDepthPreset(id).catch(() => {});
    const updated = await listCustomDepthPresets().catch(() =>
      customPresets.filter((p) => p.id !== id)
    );
    setCustomPresets(updated);
  };

  const catPresets = CAPTION_PRESETS.filter((p) => p.category === presetCat);
  const sfxCount = words.filter((w) => Boolean(w.sfx)).length;

  return (
    <aside className="glass-panel flex h-full flex-col overflow-hidden border-y-0 border-r-0 border-l border-white/10">
      <StudioTabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        className="flex h-full flex-col"
      >
        {/* Top Inspector Tab Strip */}
        <div className="border-b border-white/10 p-2.5">
          <StudioTabsList className="grid w-full grid-cols-6 gap-0.5">
            <StudioTabsTrigger value="depth3d" title="3D Depth Studio (7 Templates)">
              <Box className="h-3.5 w-3.5" />
            </StudioTabsTrigger>
            <StudioTabsTrigger value="templates" title="40+ Classic Presets">
              <LayoutGrid className="h-3.5 w-3.5" />
            </StudioTabsTrigger>
            <StudioTabsTrigger value="style" title="Typography & Style">
              <Palette className="h-3.5 w-3.5" />
            </StudioTabsTrigger>
            <StudioTabsTrigger value="depth" title="AI Portrait Mask">
              <Layers className="h-3.5 w-3.5" />
            </StudioTabsTrigger>
            <StudioTabsTrigger value="audio" title="SFX & Voice Enhancer">
              <AudioLines className="h-3.5 w-3.5" />
            </StudioTabsTrigger>
            <StudioTabsTrigger value="relight" title="Relight & Color Grade">
              <Sun className="h-3.5 w-3.5" />
            </StudioTabsTrigger>
          </StudioTabsList>
          <p className="mt-1.5 text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
            {activeTab === "depth3d" && "3D Depth Studio (7 Flagship Engines)"}
            {activeTab === "templates" && `Templates (${CAPTION_PRESETS.length} All Free)`}
            {activeTab === "style" && "Style & 3D Typography"}
            {activeTab === "depth" && "AI Portrait Depth Mask"}
            {activeTab === "audio" && "SFX & Audio Mastering"}
            {activeTab === "relight" && "Relight & Framing"}
          </p>
        </div>

        {/* Scrollable Inspector Body */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {/* 0. 3D DEPTH STUDIO (7 ARCHITECTURALLY DISTINCT DUAL-LAYER TEMPLATES) */}
          <StudioTabsContent value="depth3d" className="mt-0 space-y-3.5">
            <div className="rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-500/12 via-violet-500/10 to-cyan-500/10 p-3">
              <p className="text-[11px] font-bold text-white">
                4-Stage Dual-Layer 3D Engine
              </p>
              <p className="mt-0.5 text-[10px] leading-snug text-slate-300">
                Selecting any template auto-enables MediaPipe 3D masking (`feather: 3px`, `threshold: 0.52`) — runs identically in live 60fps preview &amp; MP4 export.
              </p>
              {depthStatus && (
                <p className="mt-2 rounded-md bg-black/45 px-2 py-1 text-[10px] text-cyan-200">
                  {depthStatus}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              {DEPTH_TEMPLATES.map((tmpl) => {
                const isSelected = depthStudio.active && depthStudio.templateId === tmpl.id;
                return (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => {
                      ensureDepthFontsLoaded();
                      selectDepthTemplate(tmpl.id);
                    }}
                    className={cn(
                      "w-full overflow-hidden rounded-2xl border p-3 text-left transition",
                      isSelected
                        ? "border-rose-400/80 bg-gradient-to-br from-rose-500/15 via-violet-500/12 to-black shadow-[0_0_24px_rgba(239,35,60,0.28)]"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25"
                    )}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-white">{tmpl.name}</span>
                      <span
                        className="shrink-0 rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-white"
                        style={{ backgroundColor: tmpl.primaryColor }}
                      >
                        {tmpl.badge}
                      </span>
                    </div>

                    {/* Live stylized mini-preview */}
                    <div className="relative flex h-16 flex-col items-center justify-center overflow-hidden rounded-xl bg-[#06060b] px-2">
                      <span
                        className="absolute top-1.5 text-[11px] text-white/90"
                        style={{
                          fontFamily: `"${tmpl.fonts[1] || "Alex Brush"}", cursive`,
                        }}
                      >
                        {tmpl.sampleLead}
                      </span>
                      <span
                        className="text-2xl font-black tracking-wide"
                        style={{
                          fontFamily: `"${tmpl.fonts[0]}", sans-serif`,
                          color: tmpl.primaryColor,
                          textShadow: `0 0 18px ${tmpl.primaryColor}`,
                        }}
                      >
                        {tmpl.sampleHero}
                      </span>
                      <span className="text-[9px] font-semibold uppercase tracking-widest text-slate-400">
                        {tmpl.sampleBottom}
                      </span>
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-[10px] text-slate-400">
                      {tmpl.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Live 3D Studio Tuning Sliders */}
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  3D Depth Controls
                </span>
                <button
                  type="button"
                  onClick={shuffleDepthRhythm}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2 py-1 text-[10px] font-bold text-violet-200 hover:bg-violet-500/25"
                >
                  <Shuffle className="h-3 w-3" />
                  Shuffle Rhythm
                </button>
              </div>

              <ControlRow
                label="Behind-Head Scale"
                valueLabel={`${depthStudio.behindHeadScale.toFixed(2)}×`}
              >
                <StudioSlider
                  value={[depthStudio.behindHeadScale]}
                  min={0.6}
                  max={1.8}
                  step={0.05}
                  onValueChange={([v]) => updateDepthStudio({ behindHeadScale: v })}
                />
              </ControlRow>

              <ControlRow
                label="Y-Offset"
                valueLabel={`${depthStudio.yOffsetPct > 0 ? "+" : ""}${depthStudio.yOffsetPct}%`}
              >
                <StudioSlider
                  value={[depthStudio.yOffsetPct]}
                  min={-25}
                  max={25}
                  step={1}
                  onValueChange={([v]) => updateDepthStudio({ yOffsetPct: v })}
                />
              </ControlRow>

              <ControlRow
                label="3D Extrude / Echo Depth"
                valueLabel={`${depthStudio.extrudeDepth}`}
              >
                <StudioSlider
                  value={[depthStudio.extrudeDepth]}
                  min={1}
                  max={14}
                  step={1}
                  onValueChange={([v]) => updateDepthStudio({ extrudeDepth: v })}
                />
              </ControlRow>

              <ControlRow
                label="Arc / Orbit Radius"
                valueLabel={`${depthStudio.orbitRadius}px`}
              >
                <StudioSlider
                  value={[depthStudio.orbitRadius]}
                  min={160}
                  max={460}
                  step={5}
                  onValueChange={([v]) => updateDepthStudio({ orbitRadius: v })}
                />
              </ControlRow>

              <ControlRow
                label="Mask Edge Feather"
                valueLabel={`${depthMask.feather}px`}
              >
                <StudioSlider
                  value={[depthMask.feather]}
                  min={0}
                  max={14}
                  step={1}
                  onValueChange={([v]) => updateDepthMask({ feather: v })}
                />
              </ControlRow>

              <ControlRow
                label="Mask Threshold"
                valueLabel={`${Math.round(depthMask.threshold * 100)}%`}
              >
                <StudioSlider
                  value={[depthMask.threshold]}
                  min={0.15}
                  max={0.85}
                  step={0.02}
                  onValueChange={([v]) => updateDepthMask({ threshold: v })}
                />
              </ControlRow>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-[10px] font-medium text-slate-300">
                  <span>Primary Accent</span>
                  <input
                    type="color"
                    value={depthStudio.primaryColor}
                    onChange={(e) => updateDepthStudio({ primaryColor: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded-lg border border-white/15 bg-black/50 p-0.5"
                  />
                </label>
                <label className="space-y-1 text-[10px] font-medium text-slate-300">
                  <span>Contrast Color</span>
                  <input
                    type="color"
                    value={depthStudio.contrastColor}
                    onChange={(e) => updateDepthStudio({ contrastColor: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded-lg border border-white/15 bg-black/50 p-0.5"
                  />
                </label>
              </div>
            </div>

            {/* Save Custom Preset to Local IndexedDB Vault */}
            <div className="space-y-2 rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.05] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Save Custom Preset (Local Vault)
              </p>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Preset name…"
                  className="w-full rounded-lg border border-white/10 bg-black/45 px-2 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400/50"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPreset}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1.5 text-[10px] font-bold text-cyan-200 ring-1 ring-cyan-400/40 hover:bg-cyan-500/30"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
              {savePresetMsg && (
                <p className="text-[10px] text-emerald-300">{savePresetMsg}</p>
              )}

              {customPresets.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {customPresets.map((cp) => (
                    <div
                      key={cp.id}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => applyCustomDepthPreset(cp)}
                        className="flex-1 truncate text-left text-[11px] font-semibold text-white hover:text-cyan-300"
                      >
                        {cp.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPreset(cp.id)}
                        className="text-rose-400 hover:text-rose-300"
                        title="Delete preset"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </StudioTabsContent>

          {/* 1. TEMPLATES */}
          <StudioTabsContent value="templates" className="mt-0 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {PRESET_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPresetCat(cat.id)}
                  className={cn(
                    "rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition",
                    presetCat === cat.id
                      ? "border-violet-400/60 bg-gradient-to-r from-cyan-500/20 to-violet-500/25 text-cyan-100"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {catPresets.map((preset) => {
                const selected = preset.id === presetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      if (preset.googleFont) loadGoogleFont(preset.googleFont);
                      if (preset.style.secondaryFontFamily) {
                        loadGoogleFont(preset.style.secondaryFontFamily);
                      }
                      applyPreset(preset.id);
                    }}
                    className={cn(
                      "group relative overflow-hidden rounded-2xl border p-3 text-left transition",
                      selected
                        ? "border-cyan-400/70 bg-gradient-to-br from-cyan-500/15 to-violet-600/15 shadow-[0_0_24px_rgba(6,182,212,0.2)]"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25"
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-white">{preset.name}</span>
                      {preset.badge && (
                        <span className="shrink-0 rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[8px] font-bold uppercase text-cyan-200">
                          {preset.badge}
                        </span>
                      )}
                    </div>
                    <div className="flex h-12 items-center justify-center rounded-xl bg-black/55 px-2">
                      <span
                        className="truncate text-lg font-black tracking-wide"
                        style={{
                          fontFamily: `"${preset.style.fontFamily}", sans-serif`,
                          fontStyle: preset.style.fontStyle,
                          color: preset.style.activeColor,
                          textShadow: preset.style.extrudeDepth
                            ? `1px 1px 0 ${preset.style.extrudeColor}, 2px 2px 0 ${preset.style.extrudeColor}, 3px 3px 10px rgba(0,0,0,0.85)`
                            : preset.style.glowIntensity
                              ? `0 0 12px ${preset.style.glowColor}`
                              : undefined,
                        }}
                      >
                        {preset.sampleWords.join(" ")}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[10px] text-slate-400">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </StudioTabsContent>

          {/* 2. STYLE */}
          <StudioTabsContent value="style" className="mt-0 space-y-4">
            <ControlRow label="Caption Layout Style">
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "hero-stack", label: "Hero Stack" },
                    { id: "behind-head-stack", label: "3D Head" },
                    { id: "inline", label: "Inline Pop" },
                  ] as { id: CaptionLayoutMode; label: string }[]
                ).map((lay) => (
                  <button
                    key={lay.id}
                    type="button"
                    onClick={() => updateStyle({ layoutMode: lay.id })}
                    className={cn(
                      "rounded-lg border py-1.5 text-[10px] font-bold transition",
                      (style.layoutMode ?? "hero-stack") === lay.id
                        ? "border-violet-400/60 bg-violet-500/20 text-violet-100"
                        : "border-white/10 bg-white/[0.03] text-slate-400"
                    )}
                  >
                    {lay.label}
                  </button>
                ))}
              </div>
            </ControlRow>

            {(style.layoutMode ?? "hero-stack") !== "inline" && (
              <div className="space-y-2.5 rounded-2xl border border-violet-400/25 bg-violet-500/[0.06] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-violet-200">
                  Hero Word Lockup
                </p>
                <ControlRow label="Big Hero Word" valueLabel={`${(style.heroScale ?? 2.05).toFixed(2)}×`}>
                  <StudioSlider
                    value={[style.heroScale ?? 2.05]}
                    min={1.3}
                    max={3.0}
                    step={0.05}
                    onValueChange={([v]) => updateStyle({ heroScale: v })}
                  />
                </ControlRow>
                <ControlRow label="Small Lead Words" valueLabel={`${(style.supportScale ?? 0.44).toFixed(2)}×`}>
                  <StudioSlider
                    value={[style.supportScale ?? 0.44]}
                    min={0.28}
                    max={0.75}
                    step={0.02}
                    onValueChange={([v]) => updateStyle({ supportScale: v })}
                  />
                </ControlRow>
                <ControlRow label="Which Word Gets Big?">
                  <div className="grid grid-cols-4 gap-1">
                    {(["last", "middle", "longest", "emphasized"] as const).map((strat) => (
                      <button
                        key={strat}
                        type="button"
                        onClick={() => updateStyle({ heroWordStrategy: strat })}
                        className={cn(
                          "rounded-md border py-1 text-[9px] font-bold capitalize",
                          (style.heroWordStrategy ?? "last") === strat
                            ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                            : "border-white/10 text-slate-400"
                        )}
                      >
                        {strat === "emphasized" ? "Emph" : strat}
                      </button>
                    ))}
                  </div>
                </ControlRow>
              </div>
            )}

            <ControlRow label="Font Family">
              <select
                value={style.fontFamily}
                onChange={(e) => {
                  const fam = e.target.value;
                  loadGoogleFont(fam);
                  updateStyle({ fontFamily: fam });
                }}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c15] px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400/50"
              >
                {GOOGLE_FONT_OPTIONS.map((fam) => (
                  <option key={fam} value={fam} className="bg-[#0a0c15]">
                    {fam}
                  </option>
                ))}
              </select>
            </ControlRow>

            <ControlRow label="Animation Mode">
              <select
                value={style.animationMode}
                onChange={(e) => updateStyle({ animationMode: e.target.value as AnimationMode })}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c15] px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400/50"
              >
                <option value="spring-pop">Spring Pop</option>
                <option value="fade-slide">Fade Slide</option>
                <option value="karaoke">Karaoke Highlight</option>
                <option value="typewriter">Typewriter</option>
                <option value="bounce">Bounce</option>
              </select>
            </ControlRow>

            <ControlRow label="Text Case">
              <div className="grid grid-cols-3 gap-1.5">
                {(["upper", "title", "normal"] as TextCaseMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateStyle({ textCase: mode })}
                    className={cn(
                      "rounded-lg border py-1.5 text-[10px] font-bold uppercase transition",
                      style.textCase === mode
                        ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                        : "border-white/10 bg-white/[0.03] text-slate-400"
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </ControlRow>

            <ControlRow label="Font Size" valueLabel={`${style.fontSize}px`}>
              <StudioSlider
                value={[style.fontSize]}
                min={36}
                max={200}
                step={2}
                onValueChange={([v]) => updateStyle({ fontSize: v })}
              />
            </ControlRow>

            <ControlRow label="Words Per Line" valueLabel={`${style.wordsPerLine}`}>
              <StudioSlider
                value={[style.wordsPerLine]}
                min={1}
                max={6}
                step={1}
                onValueChange={([v]) => updateStyle({ wordsPerLine: v })}
              />
            </ControlRow>

            <div className="grid grid-cols-2 gap-3">
              <ControlRow label="Pos X" valueLabel={`${style.positionX}%`}>
                <StudioSlider
                  value={[style.positionX]}
                  min={10}
                  max={90}
                  step={1}
                  onValueChange={([v]) => updateStyle({ positionX: v })}
                />
              </ControlRow>
              <ControlRow label="Pos Y" valueLabel={`${style.positionY}%`}>
                <StudioSlider
                  value={[style.positionY]}
                  min={8}
                  max={92}
                  step={1}
                  onValueChange={([v]) => updateStyle({ positionY: v })}
                />
              </ControlRow>
            </div>

            <ControlRow label="Scale" valueLabel={`${style.scale.toFixed(2)}×`}>
              <StudioSlider
                value={[style.scale]}
                min={0.5}
                max={2.2}
                step={0.05}
                onValueChange={([v]) => updateStyle({ scale: v })}
              />
            </ControlRow>

            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                3D Perspective Tilt
              </p>
              <ControlRow label="Rotate X" valueLabel={`${style.rotateX}°`}>
                <StudioSlider
                  value={[style.rotateX]}
                  min={-40}
                  max={40}
                  step={1}
                  onValueChange={([v]) => updateStyle({ rotateX: v })}
                />
              </ControlRow>
              <ControlRow label="Rotate Y" valueLabel={`${style.rotateY}°`}>
                <StudioSlider
                  value={[style.rotateY]}
                  min={-40}
                  max={40}
                  step={1}
                  onValueChange={([v]) => updateStyle({ rotateY: v })}
                />
              </ControlRow>
              <ControlRow label="Skew" valueLabel={`${style.skewX}°`}>
                <StudioSlider
                  value={[style.skewX]}
                  min={-25}
                  max={25}
                  step={1}
                  onValueChange={([v]) => updateStyle({ skewX: v })}
                />
              </ControlRow>
              <ControlRow
                label="Perspective Strength"
                valueLabel={`${style.perspectiveDepth ?? 70}%`}
              >
                <StudioSlider
                  value={[style.perspectiveDepth ?? 70]}
                  min={0}
                  max={100}
                  step={2}
                  onValueChange={([v]) => updateStyle({ perspectiveDepth: v })}
                />
              </ControlRow>
              <ControlRow
                label="3D Ambient Shadow"
                valueLabel={`${style.ambientShadow ?? 60}%`}
              >
                <StudioSlider
                  value={[style.ambientShadow ?? 60]}
                  min={0}
                  max={100}
                  step={2}
                  onValueChange={([v]) => updateStyle({ ambientShadow: v })}
                />
              </ControlRow>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-medium text-slate-200">Bevel Rim Highlight</span>
                <StudioSwitch
                  checked={Boolean(style.bevelHighlight)}
                  onCheckedChange={(checked) => updateStyle({ bevelHighlight: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Metallic Face Sheen</span>
                <StudioSwitch
                  checked={Boolean(style.metallicSheen)}
                  onCheckedChange={(checked) => updateStyle({ metallicSheen: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Light Sweep FX</span>
                <StudioSwitch
                  checked={Boolean(style.scanSweep)}
                  onCheckedChange={(checked) => updateStyle({ scanSweep: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Liquid Gold / Chrome Reflection</span>
                <StudioSwitch
                  checked={Boolean(style.chromeReflection)}
                  onCheckedChange={(checked) => updateStyle({ chromeReflection: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Hollow Wireframe X-Ray</span>
                <StudioSwitch
                  checked={Boolean(style.outlineOnlyInactive)}
                  onCheckedChange={(checked) => updateStyle({ outlineOnlyInactive: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Comic Double Outline Sticker</span>
                <StudioSwitch
                  checked={Boolean(style.doubleOutline)}
                  onCheckedChange={(checked) => updateStyle({ doubleOutline: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-200">Paired Accent / Script Font</span>
                <StudioSwitch
                  checked={Boolean(style.mixedSerifAccent)}
                  onCheckedChange={(checked) => updateStyle({ mixedSerifAccent: checked })}
                />
              </div>
              {style.mixedSerifAccent && (
                <select
                  value={style.secondaryFontFamily || "Playfair Display"}
                  onChange={(e) => {
                    const fam = e.target.value;
                    loadGoogleFont(fam);
                    updateStyle({ secondaryFontFamily: fam });
                  }}
                  className="w-full rounded-xl border border-white/10 bg-[#0a0c15] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-cyan-400/50"
                >
                  {GOOGLE_FONT_OPTIONS.map((fam) => (
                    <option key={fam} value={fam} className="bg-[#0a0c15]">
                      {fam}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-[11px] font-medium text-slate-300">
                <span>Active Word</span>
                <input
                  type="color"
                  value={style.activeColor.startsWith("#") ? style.activeColor : "#22D3EE"}
                  onChange={(e) => updateStyle({ activeColor: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded-lg border border-white/15 bg-black/40 p-0.5"
                />
              </label>
              <label className="space-y-1 text-[11px] font-medium text-slate-300">
                <span>Inactive Text</span>
                <input
                  type="color"
                  value={style.inactiveColor.startsWith("#") ? style.inactiveColor : "#FFFFFF"}
                  onChange={(e) => updateStyle({ inactiveColor: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded-lg border border-white/15 bg-black/40 p-0.5"
                />
              </label>
              <label className="space-y-1 text-[11px] font-medium text-slate-300">
                <span>Stroke Color</span>
                <input
                  type="color"
                  value={style.strokeColor.startsWith("#") ? style.strokeColor : "#000000"}
                  onChange={(e) => updateStyle({ strokeColor: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded-lg border border-white/15 bg-black/40 p-0.5"
                />
              </label>
              <label className="space-y-1 text-[11px] font-medium text-slate-300">
                <span>Glow Color</span>
                <input
                  type="color"
                  value={style.glowColor.startsWith("#") ? style.glowColor : "#06B6D4"}
                  onChange={(e) => updateStyle({ glowColor: e.target.value })}
                  className="h-8 w-full cursor-pointer rounded-lg border border-white/15 bg-black/40 p-0.5"
                />
              </label>
            </div>

            <ControlRow label="Stroke Width" valueLabel={`${style.strokeWidth}px`}>
              <StudioSlider
                value={[style.strokeWidth]}
                min={0}
                max={16}
                step={0.5}
                onValueChange={([v]) => updateStyle({ strokeWidth: v })}
              />
            </ControlRow>

            <ControlRow label="Glow Intensity" valueLabel={`${style.glowIntensity}`}>
              <StudioSlider
                value={[style.glowIntensity]}
                min={0}
                max={40}
                step={1}
                onValueChange={([v]) => updateStyle({ glowIntensity: v })}
              />
            </ControlRow>

            <ControlRow label="Drop Shadow" valueLabel={`${style.shadowBlur}px`}>
              <StudioSlider
                value={[style.shadowBlur]}
                min={0}
                max={48}
                step={1}
                onValueChange={([v]) => updateStyle({ shadowBlur: v })}
              />
            </ControlRow>

            <ControlRow label="3D Extrude Depth" valueLabel={`${style.extrudeDepth}`}>
              <StudioSlider
                value={[style.extrudeDepth]}
                min={0}
                max={14}
                step={1}
                onValueChange={([v]) => updateStyle({ extrudeDepth: v })}
              />
            </ControlRow>

            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200">Background Pill</span>
                <StudioSwitch
                  checked={style.backgroundPill}
                  onCheckedChange={(checked) => updateStyle({ backgroundPill: checked })}
                />
              </div>
              {style.backgroundPill && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1 text-[10px] text-slate-400">
                      <span>Pill Color</span>
                      <input
                        type="color"
                        value={style.pillColor}
                        onChange={(e) => updateStyle({ pillColor: e.target.value })}
                        className="h-7 w-full cursor-pointer rounded border border-white/15 bg-black/40"
                      />
                    </label>
                    <ControlRow label="Radius" valueLabel={`${style.pillRadius}px`}>
                      <StudioSlider
                        value={[style.pillRadius]}
                        min={0}
                        max={48}
                        step={1}
                        onValueChange={([v]) => updateStyle({ pillRadius: v })}
                      />
                    </ControlRow>
                  </div>
                  <ControlRow label="Opacity" valueLabel={`${Math.round(style.pillOpacity * 100)}%`}>
                    <StudioSlider
                      value={[style.pillOpacity]}
                      min={0.15}
                      max={1}
                      step={0.05}
                      onValueChange={([v]) => updateStyle({ pillOpacity: v })}
                    />
                  </ControlRow>
                </>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium text-slate-200">Active Word Pill</span>
                <StudioSwitch
                  checked={style.activeWordPill}
                  onCheckedChange={(checked) => updateStyle({ activeWordPill: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-200">Gradient Active Fill</span>
                <StudioSwitch
                  checked={style.gradientActive}
                  onCheckedChange={(checked) => updateStyle({ gradientActive: checked })}
                />
              </div>
            </div>
          </StudioTabsContent>

          {/* 3. 3D DEPTH MASK */}
          <StudioTabsContent value="depth" className="mt-0 space-y-4">
            <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.06] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-white">Enable 3D Depth Mask</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    MediaPipe Selfie Segmentation puts captions behind speaker&apos;s head.
                  </p>
                </div>
                <StudioSwitch
                  checked={depthMask.enabled}
                  onCheckedChange={(checked) => updateDepthMask({ enabled: checked })}
                />
              </div>
              {depthStatus && (
                <p className="mt-2.5 rounded-lg bg-black/40 px-2.5 py-1.5 text-[10px] text-cyan-200">
                  {depthStatus}
                </p>
              )}
            </div>

            <ControlRow label="Caption Layer Order">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateDepthMask({ layerOrder: "behind" })}
                  className={cn(
                    "rounded-xl border py-2 text-[11px] font-bold transition",
                    depthMask.layerOrder === "behind"
                      ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                      : "border-white/10 bg-white/[0.03] text-slate-400"
                  )}
                >
                  Behind Subject
                </button>
                <button
                  type="button"
                  onClick={() => updateDepthMask({ layerOrder: "front" })}
                  className={cn(
                    "rounded-xl border py-2 text-[11px] font-bold transition",
                    depthMask.layerOrder === "front"
                      ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                      : "border-white/10 bg-white/[0.03] text-slate-400"
                  )}
                >
                  In Front
                </button>
              </div>
            </ControlRow>

            <div className="space-y-2.5 rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-white">AI Auto-Position Behind Head</p>
                  <p className="text-[10px] text-slate-400">
                    Detects head crown &amp; scales hero text so letters peek cleanly around BOTH sides — never hidden!
                  </p>
                </div>
                <StudioSwitch
                  checked={Boolean(depthMask.autoPosition)}
                  onCheckedChange={(checked) => updateDepthMask({ autoPosition: checked })}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const b = getLatestSubjectBounds();
                  updateDepthMask({ enabled: true, layerOrder: "behind", autoPosition: true });
                  if (b.found) {
                    updateStyle({
                      positionX: Math.round(Math.max(30, Math.min(70, b.centerX * 100))),
                      positionY: b.recommendedPosY,
                      scale: b.recommendedScale,
                      layoutMode: "behind-head-stack",
                    });
                  } else {
                    updateStyle({
                      positionX: 50,
                      positionY: 28,
                      layoutMode: "behind-head-stack",
                    });
                  }
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Snap Behind Head Now
              </button>
            </div>

            <ControlRow
              label="Edge Sharpness (Anti-Pixelation)"
              valueLabel={`${depthMask.edgeRefinement ?? 82}%`}
            >
              <StudioSlider
                value={[depthMask.edgeRefinement ?? 82]}
                min={0}
                max={100}
                step={2}
                onValueChange={([v]) => updateDepthMask({ edgeRefinement: v })}
              />
            </ControlRow>

            <ControlRow label="Edge Feathering" valueLabel={`${depthMask.feather}px`}>
              <StudioSlider
                value={[depthMask.feather]}
                min={0}
                max={16}
                step={1}
                onValueChange={([v]) => updateDepthMask({ feather: v })}
              />
            </ControlRow>

            <ControlRow label="Mask Threshold" valueLabel={`${Math.round(depthMask.threshold * 100)}%`}>
              <StudioSlider
                value={[depthMask.threshold]}
                min={0.15}
                max={0.85}
                step={0.02}
                onValueChange={([v]) => updateDepthMask({ threshold: v })}
              />
            </ControlRow>

            <ControlRow
              label="Temporal Smoothing (Anti-Flicker)"
              valueLabel={`${Math.round((depthMask.temporalSmoothing ?? 0.45) * 100)}%`}
            >
              <StudioSlider
                value={[depthMask.temporalSmoothing ?? 0.45]}
                min={0}
                max={0.85}
                step={0.05}
                onValueChange={([v]) => updateDepthMask({ temporalSmoothing: v })}
              />
            </ControlRow>

            <ControlRow
              label="Depth Shadow Cast"
              valueLabel={`${depthMask.depthShadow ?? 62}%`}
            >
              <StudioSlider
                value={[depthMask.depthShadow ?? 62]}
                min={0}
                max={100}
                step={2}
                onValueChange={([v]) => updateDepthMask({ depthShadow: v })}
              />
            </ControlRow>

            <div className="space-y-3 rounded-2xl border border-violet-400/25 bg-violet-500/[0.06] p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white">Speaker Rim Light Glow</p>
                  <p className="text-[10px] text-slate-400">Studio neon halo separating speaker from 3D text.</p>
                </div>
                <StudioSwitch
                  checked={Boolean(depthMask.rimLightEnabled)}
                  onCheckedChange={(checked) => updateDepthMask({ rimLightEnabled: checked })}
                />
              </div>
              {depthMask.rimLightEnabled && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center gap-2">
                    {["#06B6D4", "#7C3AED", "#FFFFFF", "#F59E0B", "#F43F5E"].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateDepthMask({ rimLightColor: c })}
                        className={cn(
                          "h-6 w-6 rounded-full border transition hover:scale-110",
                          (depthMask.rimLightColor || "#06B6D4") === c
                            ? "border-white ring-2 ring-cyan-400/70"
                            : "border-white/25"
                        )}
                        style={{ backgroundColor: c }}
                        aria-label={`Rim light ${c}`}
                      />
                    ))}
                  </div>
                  <ControlRow
                    label="Rim Intensity"
                    valueLabel={`${depthMask.rimLightIntensity ?? 48}%`}
                  >
                    <StudioSlider
                      value={[depthMask.rimLightIntensity ?? 48]}
                      min={0}
                      max={100}
                      step={2}
                      onValueChange={([v]) => updateDepthMask({ rimLightIntensity: v })}
                    />
                  </ControlRow>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <span className="text-[11px] font-medium text-slate-200">Preview Alpha Matte</span>
              <StudioSwitch
                checked={Boolean(depthMask.showMaskPreview)}
                onCheckedChange={(checked) => updateDepthMask({ showMaskPreview: checked })}
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-slate-400">
              <strong className="text-slate-200">Pro tip:</strong> Pair this with any{" "}
              <span className="text-cyan-300">3D &amp; Depth</span> preset (like{" "}
              <em>Behind-Head Bold</em>) and move Position Y to ~32–40% for dramatic viral framing. Works best on clear talking-head footage.
            </div>
          </StudioTabsContent>

          {/* 4. SFX & AUDIO */}
          <StudioTabsContent value="audio" className="mt-0 space-y-4">
            <div className="space-y-3 rounded-2xl border border-violet-400/25 bg-violet-500/[0.07] p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white">Studio Voice Enhancer</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    85Hz HPF • +3.5dB @ 3.2kHz • +2dB Air • Compressor
                  </p>
                </div>
                <StudioSwitch
                  checked={audio.voiceEnhancerEnabled}
                  onCheckedChange={(checked) => updateAudio({ voiceEnhancerEnabled: checked })}
                />
              </div>
              <ControlRow
                label="Enhancer Strength"
                valueLabel={`${audio.voiceEnhancerStrength}%`}
              >
                <StudioSlider
                  value={[audio.voiceEnhancerStrength]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={([v]) => updateAudio({ voiceEnhancerStrength: v })}
                />
              </ControlRow>
            </div>

            <ControlRow label="Master Volume" valueLabel={`${audio.masterVolume}%`}>
              <StudioSlider
                value={[audio.masterVolume]}
                min={0}
                max={150}
                step={1}
                onValueChange={([v]) => updateAudio({ masterVolume: v })}
              />
            </ControlRow>

            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Word-Synced SFX</span>
                <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                  {sfxCount} placed
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={applyAutoSfx}
                  disabled={words.length === 0}
                  className="cosmic-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold text-white disabled:opacity-45"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Auto-SFX
                </button>
                <button
                  type="button"
                  onClick={clearAllSfx}
                  disabled={sfxCount === 0}
                  className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-slate-300 hover:text-rose-300 disabled:opacity-35"
                  title="Clear all SFX"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <ControlRow label="Global SFX Volume" valueLabel={`${audio.sfxVolume}%`}>
                <StudioSlider
                  value={[audio.sfxVolume]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={([v]) => updateAudio({ sfxVolume: v })}
                />
              </ControlRow>

              <p className="pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Audition Procedural SFX
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {SFX_OPTIONS.map((sfx) => (
                  <button
                    key={sfx.id}
                    type="button"
                    onClick={() => playSfxPreview(sfx.id, Math.max(0.25, audio.sfxVolume / 100))}
                    className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:bg-cyan-500/10"
                  >
                    <Volume2 className="h-3 w-3 shrink-0 text-cyan-400" />
                    <span className="truncate">{sfx.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </StudioTabsContent>

          {/* 5. RELIGHT & FRAMING */}
          <StudioTabsContent value="relight" className="mt-0 space-y-4">
            <div className="grid grid-cols-2 gap-1.5">
              {RELIGHT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateRelight({ presetId: p.id, ...p.settings })}
                  className={cn(
                    "rounded-xl border px-2.5 py-2 text-left transition",
                    relight.presetId === p.id
                      ? "border-amber-400/60 bg-amber-500/15 text-amber-100"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25"
                  )}
                >
                  <p className="text-[11px] font-bold">{p.label}</p>
                  <p className="mt-0.5 line-clamp-1 text-[9px] text-slate-400">{p.description}</p>
                </button>
              ))}
            </div>

            <ControlRow
              label="Exposure / Relight Glow"
              valueLabel={`${relight.exposure > 0 ? "+" : ""}${relight.exposure}`}
            >
              <StudioSlider
                value={[relight.exposure]}
                min={-50}
                max={50}
                step={1}
                onValueChange={([v]) => updateRelight({ presetId: "custom", exposure: v })}
              />
            </ControlRow>

            <ControlRow label="Contrast" valueLabel={`${relight.contrast}%`}>
              <StudioSlider
                value={[relight.contrast]}
                min={50}
                max={180}
                step={1}
                onValueChange={([v]) => updateRelight({ presetId: "custom", contrast: v })}
              />
            </ControlRow>

            <ControlRow label="Saturation" valueLabel={`${relight.saturation}%`}>
              <StudioSlider
                value={[relight.saturation]}
                min={0}
                max={200}
                step={1}
                onValueChange={([v]) => updateRelight({ presetId: "custom", saturation: v })}
              />
            </ControlRow>

            <ControlRow
              label="Warmth"
              valueLabel={`${relight.warmth > 0 ? "+" : ""}${relight.warmth}`}
            >
              <StudioSlider
                value={[relight.warmth]}
                min={-50}
                max={50}
                step={1}
                onValueChange={([v]) => updateRelight({ presetId: "custom", warmth: v })}
              />
            </ControlRow>

            <ControlRow label="Vignette" valueLabel={`${relight.vignette}%`}>
              <StudioSlider
                value={[relight.vignette]}
                min={0}
                max={100}
                step={1}
                onValueChange={([v]) => updateRelight({ presetId: "custom", vignette: v })}
              />
            </ControlRow>

            {/* Crop & Zoom */}
            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Smart Crop &amp; Framing
              </p>
              <ControlRow label="Zoom" valueLabel={`${crop.zoom.toFixed(2)}×`}>
                <StudioSlider
                  value={[crop.zoom]}
                  min={1}
                  max={2.4}
                  step={0.05}
                  onValueChange={([v]) => updateCrop({ zoom: v })}
                />
              </ControlRow>
              <ControlRow label="Pan X" valueLabel={`${crop.offsetX}%`}>
                <StudioSlider
                  value={[crop.offsetX]}
                  min={-100}
                  max={100}
                  step={1}
                  onValueChange={([v]) => updateCrop({ offsetX: v })}
                />
              </ControlRow>
              <ControlRow label="Pan Y" valueLabel={`${crop.offsetY}%`}>
                <StudioSlider
                  value={[crop.offsetY]}
                  min={-100}
                  max={100}
                  step={1}
                  onValueChange={([v]) => updateCrop({ offsetY: v })}
                />
              </ControlRow>
            </div>
          </StudioTabsContent>
        </div>
      </StudioTabs>
    </aside>
  );
}
