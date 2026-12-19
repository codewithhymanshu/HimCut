"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FolderOpen, Sparkles, Menu, X } from "lucide-react";
import { HimCutLogo } from "@/components/HimCutLogo";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#presets", label: "Presets" },
  { href: "#process", label: "Process" },
  { href: "#why-free", label: "Why Free" },
  { href: "#reviews", label: "Reviews" },
  { href: "#faq", label: "FAQ" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 px-4 pt-3 sm:px-6">
      <nav
        aria-label="Primary Navigation"
        className="glass-panel-strong mx-auto flex max-w-7xl items-center justify-between rounded-2xl px-4 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.45)] sm:px-6"
      >
        <Link href="/" className="flex items-center transition hover:opacity-90">
          <HimCutLogo size="md" />
        </Link>

        {/* Center Nav Links */}
        <div className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-slate-300 transition hover:text-cyan-300"
            >
              {item.label}
            </a>
          ))}
        </div>

        {/* Right Actions — Zero Login / Zero Pricing */}
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/projects"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/40 hover:bg-white/[0.08] hover:text-white"
          >
            <FolderOpen className="h-3.5 w-3.5 text-cyan-400" />
            My Projects
          </Link>
          <Link
            href="/editor"
            className="cosmic-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Open HimCut Studio
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex rounded-lg border border-white/10 p-2 text-slate-200 transition hover:bg-white/10 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="glass-panel-strong mx-auto mt-2 max-w-7xl rounded-2xl p-4 md:hidden">
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/5 hover:text-cyan-300"
              >
                {item.label}
              </a>
            ))}
            <div className="my-2 h-px bg-white/10" />
            <Link
              href="/projects"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <FolderOpen className="h-4 w-4 text-cyan-400" />
              My Projects
            </Link>
            <Link
              href="/clips"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/15 px-4 py-2.5 text-sm font-semibold text-violet-200"
            >
              AI Clip Finder
            </Link>
            <Link
              href="/editor"
              onClick={() => setMobileOpen(false)}
              className="cosmic-btn flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
            >
              <Sparkles className="h-4 w-4" />
              Open HimCut Studio
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
