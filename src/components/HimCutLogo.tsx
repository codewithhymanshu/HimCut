import React from "react";
import { BRAND_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

interface HimCutLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
}

export function HimCutLogo({ className, size = "md", showWordmark = true }: HimCutLogoProps) {
  const iconSize = size === "sm" ? 26 : size === "lg" ? 40 : 32;
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span className="relative inline-flex items-center justify-center">
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="drop-shadow-[0_0_12px_rgba(6,182,212,0.55)]"
        >
          <defs>
            <linearGradient id="himcutPrismGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#06B6D4" />
              <stop offset="52%" stopColor="#4F46E5" />
              <stop offset="100%" stopColor="#7C3AED" />
            </linearGradient>
            <linearGradient id="himcutBladeSheen" x1="12" y1="8" x2="30" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#67E8F9" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          {/* Rounded prism tile */}
          <rect
            x="2"
            y="2"
            width="36"
            height="36"
            rx="11"
            fill="#0A0C16"
            stroke="url(#himcutPrismGrad)"
            strokeWidth="2"
          />
          {/* Geometric Play-Blade / Scissor Prism */}
          <path
            d="M12.5 9.5L31.5 20L12.5 30.5L16.2 20L12.5 9.5Z"
            fill="url(#himcutPrismGrad)"
          />
          {/* Diagonal blade slice cut */}
          <path
            d="M10.5 26.5L29.5 13.5"
            stroke="#0A0C16"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M12.5 9.5L22.6 15.1L16.2 20L12.5 9.5Z"
            fill="url(#himcutBladeSheen)"
            opacity="0.92"
          />
          {/* Neon prism spark */}
          <circle cx="29.5" cy="11.5" r="1.8" fill="#22D3EE" />
        </svg>
      </span>
      {showWordmark && (
        <span className={cn("font-display font-extrabold tracking-tight text-white", textSize)}>
          Him<span className="bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-transparent">Cut</span>
          <span className="sr-only"> — {BRAND_NAME}</span>
        </span>
      )}
    </span>
  );
}
