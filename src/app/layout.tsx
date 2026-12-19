import type { Metadata, Viewport } from "next";
import {
  DM_Sans,
  Manrope,
  Work_Sans,
  Unbounded,
  Bebas_Neue,
  Noto_Sans_Devanagari,
} from "next/font/google";
import "./globals.css";
import { BRAND_DESCRIPTION, BRAND_NAME } from "@/lib/config";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-work-sans",
  display: "swap",
});

const unbounded = Unbounded({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-unbounded",
  display: "swap",
});

const bebasNeue = Bebas_Neue({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-bebas",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND_NAME} | Free AI Auto-Captions Generator for Reels & Shorts`,
  description: BRAND_DESCRIPTION,
  keywords: [
    "HimCut",
    "free auto captions",
    "Hinglish captions generator",
    "AI subtitles",
    "3D behind head text",
    "watermark free video editor",
    "Reels captions",
    "Shorts captions",
  ],
  openGraph: {
    title: `${BRAND_NAME} | Free AI Auto-Captions Generator for Reels & Shorts`,
    description: BRAND_DESCRIPTION,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#07070B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${dmSans.variable} ${manrope.variable} ${workSans.variable} ${unbounded.variable} ${bebasNeue.variable} ${notoDevanagari.variable}`}
    >
      <body className="cosmic-noise min-h-screen bg-[#07070B] text-[#F4F4F5] antialiased selection:bg-violet-500/35 selection:text-white">
        {children}
      </body>
    </html>
  );
}
