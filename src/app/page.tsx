import { Navbar } from "@/components/landing/Navbar";
import { HeroDropzone } from "@/components/landing/HeroDropzone";
import { PresetMarquee } from "@/components/landing/PresetMarquee";
import { ProcessSection } from "@/components/landing/ProcessSection";
import { MobilePreviewSection } from "@/components/landing/MobilePreviewSection";
import { ReviewsSection } from "@/components/landing/ReviewsSection";
import { FreeShowcaseSection } from "@/components/landing/FreeShowcaseSection";
import { FaqAndFooter } from "@/components/landing/FaqAndFooter";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#05050A]">
      <Navbar />
      <HeroDropzone />
      <PresetMarquee />
      <ProcessSection />
      <MobilePreviewSection />
      <ReviewsSection />
      <FreeShowcaseSection />
      <FaqAndFooter />
    </main>
  );
}
