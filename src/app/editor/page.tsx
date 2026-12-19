import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { HimCutStudio } from "@/components/editor/HimCutStudio";

export const metadata = {
  title: "HimCut Studio | Free AI Video Caption & 3D Depth Editor",
};

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#05050A] text-cyan-300">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="font-display text-sm font-bold">Loading HimCut Studio…</span>
        </div>
      }
    >
      <HimCutStudio />
    </Suspense>
  );
}
