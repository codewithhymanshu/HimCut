"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";
import {
  CosmicAccordion,
  CosmicAccordionItem,
  CosmicAccordionTrigger,
  CosmicAccordionContent,
} from "@/components/ui/primitives";
import { HimCutLogo } from "@/components/HimCutLogo";

const FAQS = [
  {
    q: "How does HimCut's free Hinglish AI transcription work with no API keys?",
    a: "HimCut runs quantized Whisper (onnx-community/whisper-small or whisper-base) directly inside a browser Web Worker using WebGPU acceleration with automatic WebAssembly fallback. For Hinglish mode, our built-in Devanagari-to-Roman phonetic transliterator converts Hindi words into natural creator Hinglish ('Aaj hum dekhenge…') while keeping exact word-level start/end timestamps.",
  },
  {
    q: "Why is no login or account required?",
    a: "Everything runs client-side in your browser! Your projects, transcripts, presets, thumbnails, and video blobs are saved automatically inside your device's local IndexedDB vault (/projects). Because we don't host your videos on paid cloud servers, we don't need accounts, signups, or paywalls.",
  },
  {
    q: "Are my videos uploaded anywhere or completely private?",
    a: "100% private by default. Video decoding, Whisper transcription, MediaPipe 3D behind-head segmentation, Web Audio voice mastering, and ffmpeg.wasm MP4 rendering all execute locally on your machine. (An optional Fast Cloud Mode route exists only if a self-hoster adds their own GROQ_API_KEY or GEMINI_API_KEY.)",
  },
  {
    q: "Are exported videos truly watermark-free at 1080p, 2K, and 4K 60fps?",
    a: "Yes — zero watermarks, zero logos, and zero duration caps at 720p, 1080p, 2K, and 4K 60fps. Free SRT and VTT subtitle downloads are also completely unlocked.",
  },
  {
    q: "How do Reels & Shorts safe-zone overlays work?",
    a: "Inside HimCut Studio, toggle the Safe-Zone Overlay button in the top bar to preview translucent Instagram Reels / YouTube Shorts UI boundaries (right icon column, caption bar, audio strip). Safe zones are preview-only guides and are never burned into your exported MP4.",
  },
  {
    q: "Which browsers are best supported?",
    a: "Latest Chrome, Edge, Arc, and Brave give the fastest WebGPU + SharedArrayBuffer + ffmpeg.wasm performance. Firefox and Safari also run smoothly via WebAssembly fallback. For 4K 60fps exports, a desktop laptop with 8GB+ RAM is recommended.",
  },
];

export function FaqAndFooter() {
  return (
    <>
      <section id="faq" className="relative px-4 py-20 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="mb-10 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-cyan-400">
              Got Questions?
            </p>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Frequently Asked <span className="chrome-text">Questions</span>
            </h2>
          </div>

          <CosmicAccordion type="single" collapsible defaultValue="item-0" className="space-y-3">
            {FAQS.map((faq, idx) => (
              <CosmicAccordionItem key={faq.q} value={`item-${idx}`}>
                <CosmicAccordionTrigger>{faq.q}</CosmicAccordionTrigger>
                <CosmicAccordionContent>{faq.a}</CosmicAccordionContent>
              </CosmicAccordionItem>
            ))}
          </CosmicAccordion>
        </div>
      </section>

      {/* Multi-Column Footer */}
      <footer className="border-t border-white/10 bg-[#040409] px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <Link href="/" className="inline-flex">
                <HimCutLogo size="md" />
              </Link>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
                AI Auto-Captions &amp; 3D Depth Studio — 100% Free Forever. Zero login, zero watermarks, and private local-first rendering inside your browser.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Local-First Privacy • Videos Stay On Your Device
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300">
                Studio Tools
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link href="/editor" className="transition hover:text-cyan-300">
                    HimCut Studio (/editor)
                  </Link>
                </li>
                <li>
                  <Link href="/projects" className="transition hover:text-cyan-300">
                    My Local Vault (/projects)
                  </Link>
                </li>
                <li>
                  <Link href="/clips" className="transition hover:text-cyan-300">
                    AI Clip Finder (/clips)
                  </Link>
                </li>
                <li>
                  <Link href="/editor?demo=1" className="transition hover:text-cyan-300">
                    Try Demo Reel
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300">
                Explore
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                <li>
                  <a href="#presets" className="transition hover:text-cyan-300">
                    40+ Viral Presets &amp; Fonts
                  </a>
                </li>
                <li>
                  <a href="#process" className="transition hover:text-cyan-300">
                    4-Step Workflow
                  </a>
                </li>
                <li>
                  <a href="#why-free" className="transition hover:text-cyan-300">
                    Why It&apos;s Free Forever
                  </a>
                </li>
                <li>
                  <a href="#faq" className="transition hover:text-cyan-300">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>© 2026 HimCut Studio — 100% Free &amp; Local-First</p>
            <p className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              Powered by Whisper WebGPU, MediaPipe 3D Mask &amp; ffmpeg.wasm
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
