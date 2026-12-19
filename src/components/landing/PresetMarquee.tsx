"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { Eye, Sparkles } from "lucide-react";
import { DEPTH_TEMPLATES } from "@/lib/depthTemplates";
import { ensureDepthFontsLoaded } from "@/lib/depth3DEngine";
import { preloadStudioFonts } from "@/lib/fontLoader";
import { cn } from "@/lib/utils";

const CARD_GRADIENTS: Record<string, string> = {
  "crimson-depth-editorial": "from-rose-950/90 via-neutral-950 to-black",
  "dual-layer-echo-stack": "from-amber-950/85 via-stone-950 to-black",
  "orbit-ribbon-3d": "from-sky-950/90 via-slate-950 to-indigo-950",
  "perspective-wall-3d": "from-indigo-950/95 via-violet-950/75 to-black",
  "glass-prism-depth": "from-cyan-950/90 via-slate-950 to-black",
  "editorial-zine-3d": "from-stone-900 via-zinc-950 to-black",
  "neon-cyber-glitch-3d": "from-fuchsia-950/80 via-slate-950 to-cyan-950",
};

const VIEW_BADGES = ["2.8M", "1.4M", "1.9M", "1.1M", "1.6M", "940K", "1.5M"];

export function PresetMarquee() {
  useEffect(() => {
    preloadStudioFonts();
    ensureDepthFontsLoaded();
  }, []);

  const doubled = [...DEPTH_TEMPLATES, ...DEPTH_TEMPLATES];

  return (
    <section id="presets" className="relative overflow-hidden py-14 sm:py-20">
      <div className="mx-auto mb-10 max-w-7xl px-4 text-center sm:px-6">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-200">
          <Sparkles className="h-3 w-3" />
          7 Flagship 3D Depth Studio Engines + 40 Presets — All Free
        </div>
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Dual-Layer 3D Styles That <span className="accent-text">Wrap Around You</span>
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-400">
          Crimson Depth Editorial, 3D Echo Tunnel Stack, 3D Orbit Ribbon, Perspective Block Wall, Glass Prism Parallax, Editorial Magazine Cutout &amp; Cyber-Glitch — click any card to open it straight in HimCut Studio.
        </p>
      </div>

      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#07070B] to-transparent sm:w-32" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#07070B] to-transparent sm:w-32" />

        <div className="animate-marquee gap-5 px-4">
          {doubled.map((tmpl, idx) => (
            <Link
              key={`${tmpl.id}-${idx}`}
              href={`/editor?depth=${encodeURIComponent(tmpl.id)}&demo=1`}
              className={cn(
                "group relative flex h-[360px] w-[224px] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b p-4 transition-all duration-300 hover:-translate-y-1.5 hover:border-rose-400/60 hover:shadow-[0_18px_52px_rgba(239,35,60,0.28)]",
                CARD_GRADIENTS[tmpl.id] ?? "from-slate-900 to-black"
              )}
            >
              {/* Stylized silhouette between Layer A & Layer B */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-25 blur-2xl" style={{ backgroundColor: tmpl.primaryColor }} />
                <div className="absolute bottom-[-18px] left-1/2 z-10 h-44 w-32 -translate-x-1/2 rounded-t-[60px] bg-black/65" />
                <div className="absolute bottom-[132px] left-1/2 z-10 h-16 w-14 -translate-x-1/2 rounded-full bg-black/65" />
              </div>

              <div className="relative z-20 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
                  <Eye className="h-3 w-3 text-cyan-400" />
                  {VIEW_BADGES[idx % VIEW_BADGES.length]}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white"
                  style={{ backgroundColor: tmpl.primaryColor }}
                >
                  {tmpl.badge}
                </span>
              </div>

              {/* Layer A Giant 3D Behind + Layer B Cursive/Tag Front */}
              <div className="relative z-0 flex flex-1 flex-col items-center justify-center px-1 text-center">
                <span
                  className="relative z-20 mb-[-10px] text-lg text-white"
                  style={{
                    fontFamily: `"${tmpl.fonts[1] || "Alex Brush"}", cursive`,
                    textShadow: "0 4px 14px rgba(0,0,0,0.9)",
                  }}
                >
                  {tmpl.sampleLead}
                </span>
                <span
                  className="relative z-0 block text-[42px] font-black leading-none tracking-wide"
                  style={{
                    fontFamily: `"${tmpl.fonts[0]}", sans-serif`,
                    color: tmpl.primaryColor,
                    textShadow: `0 0 26px ${tmpl.primaryColor}, 0 8px 24px rgba(0,0,0,0.9)`,
                  }}
                >
                  {tmpl.sampleHero}
                </span>
                <span className="relative z-20 mt-4 rounded-md bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-white/90 backdrop-blur">
                  {tmpl.sampleBottom}
                </span>
              </div>

              <div className="relative z-20 flex items-center justify-between rounded-2xl border border-white/10 bg-black/65 px-3 py-2 backdrop-blur-md">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white group-hover:text-rose-300">
                    {tmpl.name}
                  </p>
                  <p className="truncate text-[10px] text-slate-400">
                    {tmpl.subtitle}
                  </p>
                </div>
                <span className="shrink-0 pl-2 text-[10px] font-bold text-cyan-300">Try →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
