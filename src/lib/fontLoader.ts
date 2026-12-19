"use client";

const loadedFonts = new Set<string>();

/**
 * Dynamically loads any Google Font for editor caption rendering & waits for readiness.
 */
export async function loadGoogleFont(fontFamily: string): Promise<void> {
  if (typeof document === "undefined" || !fontFamily) return;
  const key = fontFamily.trim();
  if (loadedFonts.has(key)) return;

  const query = encodeURIComponent(key).replace(/%20/g, "+");
  const linkId = `himcut-font-${key.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;

  if (!document.getElementById(linkId)) {
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.crossOrigin = "anonymous";
    link.href = `https://fonts.googleapis.com/css2?family=${query}:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700;1,900&display=swap`;
    document.head.appendChild(link);
  }

  loadedFonts.add(key);

  if ("fonts" in document) {
    try {
      await Promise.race([
        document.fonts.load(`700 48px "${key}"`),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    } catch {
      // Fallback font renders gracefully
    }
  }
}

/**
 * Preloads the full open-source studio font library matching high-impact
 * 3D Depth, Editorial Luxury, Script/Handwritten, Neon/Tech, Comic & Hinglish presets.
 */
export function preloadStudioFonts(): void {
  if (typeof document === "undefined") return;
  const id = "himcut-studio-fonts-bundle-v2";
  if (document.getElementById(id)) return;

  const batch1 = [
    "Aldrich",
    "Alex+Brush",
    "Anton",
    "Archivo+Black",
    "Bagel+Fat+One",
    "Baloo+Bhai+2:wght@700;800",
    "Bangers",
    "Barlow+Condensed:wght@700;800;900",
    "Bebas+Neue",
    "Bodoni+Moda:ital,opsz,wght@0,6..96,700..900;1,6..96,700..900",
    "Caveat:wght@600;700",
    "Chakra+Petch:ital,wght@0,700;1,700",
    "Chango",
    "Cinzel:wght@700;900",
    "Cinzel+Decorative:wght@700;900",
    "Cormorant+Garamond:ital,wght@0,700;1,700",
    "DM+Serif+Display:ital@0;1",
    "Dancing+Script:wght@700",
    "Exo+2:ital,wght@1,700;1,800",
    "Fredoka:wght@600;700",
  ];

  const batch2 = [
    "Gloock",
    "Great+Vibes",
    "Instrument+Sans:wght@600;700",
    "Instrument+Serif:ital@0;1",
    "Kalam:wght@700",
    "Kanit:ital,wght@0,800;0,900;1,900",
    "Kaushan+Script",
    "Khand:wght@600;700",
    "Lilita+One",
    "Lora:ital,wght@0,600;1,600;1,700",
    "Luckiest+Guy",
    "Michroma",
    "Montserrat:ital,wght@0,700;0,800;0,900;1,800;1,900",
    "Newsreader:ital,opsz,wght@0,6..72,600..800;1,6..72,600..800",
    "Orbitron:wght@700;800;900",
    "Oswald:wght@600;700",
    "Outfit:wght@700;800;900",
    "Patrick+Hand",
    "Permanent+Marker",
    "Pinyon+Script",
  ];

  const batch3 = [
    "Playfair+Display:ital,wght@0,600;0,700;0,900;1,700;1,900",
    "Plus+Jakarta+Sans:wght@600;700;800",
    "Poppins:ital,wght@0,700;0,800;0,900;1,800",
    "Press+Start+2P",
    "Rajdhani:wght@600;700",
    "Russo+One",
    "Saira+Condensed:wght@700;800",
    "Saira+Extra+Condensed:wght@700;800",
    "Satisfy",
    "Teko:wght@600;700",
    "Titan+One",
    "Unbounded:wght@700;800;900",
    "Yellowtail",
  ];

  [batch1, batch2, batch3].forEach((batch, i) => {
    const linkId = `${id}-${i}`;
    if (document.getElementById(linkId)) return;
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.crossOrigin = "anonymous";
    link.href = `https://fonts.googleapis.com/css2?${batch.map((f) => `family=${f}`).join("&")}&display=swap`;
    document.head.appendChild(link);
  });
}
