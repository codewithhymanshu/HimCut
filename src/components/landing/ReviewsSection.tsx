"use client";

import React, { useState } from "react";
import { Quote } from "lucide-react";
import { cn } from "@/lib/utils";

type ReviewFilter = "all" | "creators" | "agencies";

interface ReviewItem {
  id: string;
  name: string;
  role: string;
  initials: string;
  category: "creators" | "agencies";
  metric: string;
  quote: string;
  tag: string;
  avatarGrad: string;
}

const REVIEWS: ReviewItem[] = [
  {
    id: "r1",
    name: "Aarav Sharma",
    role: "Tech & AI Reels Creator",
    initials: "AS",
    category: "creators",
    metric: "4.2M views on first reel",
    quote:
      "HimCut's Hinglish Roman transliterator actually gets words like 'dekhenge', 'bilkul', and 'sirf' right on the first pass — and exporting 4K with zero watermark for ₹0 is unreal.",
    tag: "Creator",
    avatarGrad: "from-cyan-500 to-blue-600",
  },
  {
    id: "r2",
    name: "Riya Deshmukh",
    role: "Founder, ShortForm Labs",
    initials: "RD",
    category: "agencies",
    metric: "Saved 12 hrs/week",
    quote:
      "Our editors used to juggle three paid caption tools. With HimCut running locally in Chrome, client footage never leaves the machine and we ship 40+ Reels a week twice as fast.",
    tag: "Agency",
    avatarGrad: "from-violet-500 to-fuchsia-600",
  },
  {
    id: "r3",
    name: "Kabir Malhotra",
    role: "Finance Educator (480K)",
    initials: "KM",
    category: "creators",
    metric: "+34% audience retention",
    quote:
      "The 3D behind-head depth masking + auto pop/whoosh SFX combo completely changed my hook retention. I didn't even have to create an account to try it.",
    tag: "Creator",
    avatarGrad: "from-emerald-500 to-cyan-600",
  },
  {
    id: "r4",
    name: "Sneha Iyer",
    role: "Freelance Video Editor",
    initials: "SI",
    category: "agencies",
    metric: "3x faster client turnaround",
    quote:
      "Clients always ask for SRT files and burnt-in vertical styles together. HimCut gives me both free in one click, plus the Relight glow saves dull home-office shots instantly.",
    tag: "Freelancer",
    avatarGrad: "from-amber-500 to-orange-600",
  },
  {
    id: "r5",
    name: "Vikram Nair",
    role: "Podcast Clipping Producer",
    initials: "VN",
    category: "creators",
    metric: "58% watch-through rate",
    quote:
      "The AI Clip Finder pulled the exact 45-second hook segment out of a 25-minute episode. Straight into HimCut Studio, Voice Enhancer on, done.",
    tag: "Creator",
    avatarGrad: "from-sky-500 to-indigo-600",
  },
  {
    id: "r6",
    name: "Neha Kulkarni",
    role: "Creative Director, PixelPulse",
    initials: "NK",
    category: "agencies",
    metric: "Zero software license spend",
    quote:
      "Every single preset is unlocked — Editorial Gold, Red Italic Reveal, Cyberpunk Gradient — with full undo/redo and browser-private IndexedDB projects. Incredible build.",
    tag: "Agency",
    avatarGrad: "from-rose-500 to-violet-600",
  },
];

const STATS = [
  { value: "100%", label: "Free Forever", sub: "No trials or credit cards" },
  { value: "0", label: "Watermarks", sub: "Clean exports at every tier" },
  { value: "40+", label: "Viral Presets", sub: "3D, Gold, Script, Neon & Comic" },
  { value: "4K 60fps", label: "MP4 Export", sub: "Rendered locally in-browser" },
];

export function ReviewsSection() {
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const filtered =
    filter === "all" ? REVIEWS : REVIEWS.filter((r) => r.category === filter);

  return (
    <section id="reviews" className="relative px-4 py-20 sm:px-6 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 flex flex-col items-center text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-400">
            Community Proof
          </p>
          <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Loved by <span className="chrome-text">Creators &amp; Editors</span>
          </h2>

          {/* Filter Pills */}
          <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
            {[
              { id: "all", label: `All Reviews (${REVIEWS.length})` },
              { id: "creators", label: "Creators & Influencers" },
              { id: "agencies", label: "Agencies & Freelancers" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as ReviewFilter)}
                className={cn(
                  "rounded-xl px-4 py-2 text-xs font-semibold transition",
                  filter === tab.id
                    ? "bg-gradient-to-r from-cyan-500/25 to-violet-500/30 text-cyan-200 shadow-[inset_0_0_0_1px_rgba(6,182,212,0.45)]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Review Cards */}
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="glass-panel flex flex-col justify-between rounded-3xl p-6 transition hover:border-cyan-400/35"
            >
              <div>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300">
                    {item.metric}
                  </span>
                  <Quote className="h-5 w-5 text-white/15" />
                </div>
                <p className="text-sm leading-relaxed text-slate-300">“{item.quote}”</p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br text-xs font-black text-white ${item.avatarGrad}`}
                  >
                    {item.initials}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{item.name}</p>
                    <p className="text-[11px] text-slate-400">{item.role}</p>
                  </div>
                </div>
                <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-slate-300">
                  {item.tag}
                </span>
              </div>
            </article>
          ))}
        </div>

        {/* 4-Column Impact Stats Bar */}
        <div className="glass-panel-strong mt-12 grid grid-cols-2 gap-6 rounded-3xl p-7 lg:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="font-display accent-text text-3xl font-extrabold sm:text-4xl">
                {stat.value}
              </p>
              <p className="mt-1 text-sm font-bold text-white">{stat.label}</p>
              <p className="mt-0.5 text-xs text-slate-400">{stat.sub}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
