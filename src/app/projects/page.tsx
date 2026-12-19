"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  FolderOpen,
  Copy,
  Trash2,
  Pencil,
  Check,
  X,
  HardDrive,
  Clock,
  Film,
  Sparkles,
  Scissors,
} from "lucide-react";
import { HimCutLogo } from "@/components/HimCutLogo";
import {
  listProjects,
  deleteProject,
  duplicateProject,
  saveProject,
  estimateStorageUsage,
} from "@/lib/localDb";
import type { ProjectRecord } from "@/types/studio";
import { formatBytes, formatRelativeTime, formatTimecode } from "@/lib/utils";

export default function ProjectsVaultPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [storage, setStorage] = useState({ used: 0, quota: 1, videoTotalBytes: 0 });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [list, est] = await Promise.all([listProjects(), estimateStorageUsage()]);
      setProjects(list);
      setStorage(est);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleRename = async (proj: ProjectRecord) => {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    await saveProject({ ...proj, title: trimmed });
    setEditingId(null);
    refresh();
  };

  const handleDuplicate = async (id: string) => {
    await duplicateProject(id);
    refresh();
  };

  const handleDelete = async (id: string) => {
    await deleteProject(id);
    refresh();
  };

  const usedPct = Math.min(100, Math.round((storage.used / Math.max(1, storage.quota)) * 100));

  return (
    <main className="min-h-screen bg-[#05050A] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05050A]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link href="/" className="transition hover:opacity-85">
            <HimCutLogo size="md" />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/clips"
              className="hidden items-center gap-1.5 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20 sm:inline-flex"
            >
              <Scissors className="h-3.5 w-3.5" />
              AI Clip Finder
            </Link>
            <Link
              href="/editor"
              className="cosmic-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              New Studio Project
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        {/* Title & Storage Bar */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300">
              <HardDrive className="h-3 w-3" />
              100% Local IndexedDB Vault • Zero Login
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
              My HimCut <span className="accent-text">Projects</span>
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              All videos, transcripts, presets, and edits are persisted privately inside your browser storage.
            </p>
          </div>

          <div className="glass-panel w-full max-w-xs rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Local Browser Storage</span>
              <span className="font-mono text-cyan-300">{formatBytes(storage.videoTotalBytes || storage.used)}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all"
                style={{ width: `${Math.max(2, usedPct)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[10px] text-slate-500">
              Quota ~{formatBytes(storage.quota)} • {projects.length} project{projects.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        {/* Projects Grid */}
        {loading ? (
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-panel h-72 animate-pulse rounded-3xl" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="glass-panel mt-14 flex flex-col items-center rounded-3xl border-dashed px-6 py-20 text-center">
            <FolderOpen className="mb-4 h-12 w-12 text-cyan-400/50" />
            <h2 className="font-display text-xl font-bold text-white">Your local vault is empty</h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-400">
              Drop any video in HimCut Studio or load the instant Hinglish demo reel. Every edit saves right here automatically — no login needed.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/editor"
                className="cosmic-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                Open Empty Studio
              </Link>
              <Link
                href="/editor?demo=1"
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Sparkles className="h-4 w-4" />
                Load Demo Reel
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((proj) => (
              <article
                key={proj.id}
                className="glass-panel group flex flex-col overflow-hidden rounded-3xl transition hover:border-cyan-400/45"
              >
                {/* Thumbnail */}
                <button
                  type="button"
                  onClick={() => router.push(`/editor?project=${encodeURIComponent(proj.id)}`)}
                  className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-[#0b1022] via-[#130f2b] to-[#05050a] text-left"
                >
                  {proj.thumbnailDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={proj.thumbnailDataUrl}
                      alt={proj.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Film className="h-10 w-10 text-white/20" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 flex items-center gap-2">
                    <span className="rounded-md bg-black/70 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur">
                      {formatTimecode(proj.duration)}
                    </span>
                    <span className="rounded-md border border-cyan-400/35 bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                      {proj.aspectRatio}
                    </span>
                  </div>
                  <span className="absolute right-3 top-3 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200 backdrop-blur">
                    {proj.words?.length ?? 0} words
                  </span>
                </button>

                {/* Metadata & Actions */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    {editingId === proj.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          autoFocus
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleRename(proj);
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          className="w-full rounded-lg border border-cyan-400 bg-black/50 px-2 py-1 text-sm font-semibold text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRename(proj)}
                          className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-300"
                          aria-label="Save name"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-white/10 p-1.5 text-slate-300"
                          aria-label="Cancel rename"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <h2 className="truncate font-display text-base font-bold text-white">
                        {proj.title}
                      </h2>
                    )}
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      Edited {formatRelativeTime(proj.updatedAt)}
                      {proj.videoSize ? ` • ${formatBytes(proj.videoSize)}` : ""}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Link
                      href={`/editor?project=${encodeURIComponent(proj.id)}`}
                      className="cosmic-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white"
                    >
                      Open in HimCut Studio
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(proj.id);
                        setDraftTitle(proj.title);
                      }}
                      title="Rename"
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 hover:border-cyan-400/40 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(proj.id)}
                      title="Duplicate"
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 hover:border-cyan-400/40 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(proj.id)}
                      title="Delete"
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-rose-400 hover:border-rose-400/45 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
