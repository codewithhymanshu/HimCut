export type DepthTemplateId =
  | "crimson-depth-editorial"
  | "dual-layer-echo-stack"
  | "orbit-ribbon-3d"
  | "perspective-wall-3d"
  | "glass-prism-depth"
  | "editorial-zine-3d"
  | "neon-cyber-glitch-3d";

export type SegmentLayoutOverride =
  | "auto"
  | "behind_hero_cursive"
  | "behind_white_glow_giant"
  | "floating_cursive_minimal"
  | "punch_foreground_italic"
  | "two_tone_stacked_pair"
  | "staggered_tilted_pills"
  | "face_wrap_curved_arc"
  | "echo_stack"
  | "orbit_ribbon"
  | "perspective_wall"
  | "glass_prism"
  | "zine_cutout"
  | "cyber_glitch";

export interface DepthTemplateDefinition {
  id: DepthTemplateId;
  name: string;
  subtitle: string;
  badge: string;
  fonts: string[];
  primaryColor: string;
  contrastColor: string;
  creamColor: string;
  defaultFeather: number;
  defaultThreshold: number;
  defaultExtrudeDepth: number;
  defaultOrbitRadius: number;
  sampleLead: string;
  sampleHero: string;
  sampleBottom: string;
  description: string;
  supportedLayouts: { id: SegmentLayoutOverride; label: string }[];
}

export const CRIMSON_RHYTHM_CYCLE: Exclude<SegmentLayoutOverride, "auto">[] = [
  "behind_hero_cursive",
  "behind_white_glow_giant",
  "floating_cursive_minimal",
  "punch_foreground_italic",
  "two_tone_stacked_pair",
  "staggered_tilted_pills",
  "face_wrap_curved_arc",
];

export const DEPTH_STUDIO_GOOGLE_FONTS = [
  "Anton",
  "Bebas Neue",
  "Oswald",
  "Alex Brush",
  "Great Vibes",
  "Montserrat",
  "Playfair Display",
  "Space Mono",
  "Syne",
  "Archivo Black",
] as const;

export const DEPTH_TEMPLATES: DepthTemplateDefinition[] = [
  {
    id: "crimson-depth-editorial",
    name: "Crimson Depth Editorial",
    subtitle: "FLAGSHIP 7-Layout Auto Cycle",
    badge: "FLAGSHIP",
    fonts: ["Anton", "Alex Brush", "Montserrat"],
    primaryColor: "#EF233C",
    contrastColor: "#FFFFFF",
    creamColor: "#FEF3C7",
    defaultFeather: 3,
    defaultThreshold: 0.52,
    defaultExtrudeDepth: 6,
    defaultOrbitRadius: 290,
    sampleLead: "itana bata doon",
    sampleHero: "TUJHKO",
    sampleBottom: "Chahu main yaa naa",
    description:
      "Exact flagship 7-layout rhythm: Giant #EF233C Anton behind head + Alex Brush cursive in front, white glow giant, tilted crimson/cream pills, two-tone pair & face-wrap curved arc.",
    supportedLayouts: [
      { id: "auto", label: "Auto Cycle" },
      { id: "behind_hero_cursive", label: "Behind Hero" },
      { id: "behind_white_glow_giant", label: "White Glow" },
      { id: "floating_cursive_minimal", label: "Cursive Minimal" },
      { id: "punch_foreground_italic", label: "Punch Italic" },
      { id: "two_tone_stacked_pair", label: "Two-Tone Stack" },
      { id: "staggered_tilted_pills", label: "Tilted Pills" },
      { id: "face_wrap_curved_arc", label: "Curved Arc" },
    ],
  },
  {
    id: "dual-layer-echo-stack",
    name: "3D Echo Tunnel Stack",
    subtitle: "Electric Gold Solid + Outline Wave",
    badge: "VIRAL 3D",
    fonts: ["Archivo Black", "Montserrat"],
    primaryColor: "#FBBF24",
    contrastColor: "#FFFFFF",
    creamColor: "#FEF3C7",
    defaultFeather: 3,
    defaultThreshold: 0.52,
    defaultExtrudeDepth: 5,
    defaultOrbitRadius: 280,
    sampleLead: "REAL TALK",
    sampleHero: "FOCUS",
    sampleBottom: "gold swipe bar",
    description:
      "3–5 vertically stacked echo tunnel copies behind the speaker (solid luminous gold center + hollow cascading outline waves) paired with crisp foreground swipe highlight.",
    supportedLayouts: [
      { id: "auto", label: "Auto" },
      { id: "echo_stack", label: "Echo Stack" },
      { id: "behind_hero_cursive", label: "Behind Hero" },
    ],
  },
  {
    id: "orbit-ribbon-3d",
    name: "3D Orbit & Ribbon Wrap",
    subtitle: "True Back-to-Front Spatial Ring",
    badge: "SPATIAL",
    fonts: ["Syne", "Montserrat"],
    primaryColor: "#38BDF8",
    contrastColor: "#FFFFFF",
    creamColor: "#E0F2FE",
    defaultFeather: 3,
    defaultThreshold: 0.52,
    defaultExtrudeDepth: 4,
    defaultOrbitRadius: 320,
    sampleLead: "ORBIT WRAP",
    sampleHero: "3D RING",
    sampleBottom: "cyan active glow",
    description:
      "True elliptical text ribbon wrapping around the speaker: dimmed back-arc glides behind the head on Layer A while crisp Sky Cyan active text passes in front on Layer B.",
    supportedLayouts: [
      { id: "auto", label: "Auto" },
      { id: "orbit_ribbon", label: "3D Orbit" },
    ],
  },
  {
    id: "perspective-wall-3d",
    name: "3D Perspective Block Wall",
    subtitle: "8-Layer Indigo Extruded Wall",
    badge: "PRO FX",
    fonts: ["Archivo Black", "Anton"],
    primaryColor: "#A855F7",
    contrastColor: "#FFFFFF",
    creamColor: "#312E81",
    defaultFeather: 3,
    defaultThreshold: 0.52,
    defaultExtrudeDepth: 8,
    defaultOrbitRadius: 280,
    sampleLead: "BUILD",
    sampleHero: "POWER",
    sampleBottom: "SIDE RAIL",
    description:
      "Thick 8-layer 3D extruded Archivo Black wall angled at ±12° behind the speaker, paired with vertical 90° kinetic side-rail words and slam impact bars.",
    supportedLayouts: [
      { id: "auto", label: "Auto" },
      { id: "perspective_wall", label: "Perspective Wall" },
    ],
  },
  {
    id: "glass-prism-depth",
    name: "3D Glass Prism Parallax",
    subtitle: "Chrome Behind + Frosted Glass Front",
    badge: "CHROME",
    fonts: ["Bebas Neue", "Syne", "Montserrat"],
    primaryColor: "#06B6D4",
    contrastColor: "#FFFFFF",
    creamColor: "#E0F2FE",
    defaultFeather: 3,
    defaultThreshold: 0.52,
    defaultExtrudeDepth: 6,
    defaultOrbitRadius: 290,
    sampleLead: "GLASS",
    sampleHero: "PRISM",
    sampleBottom: "cyan neon card",
    description:
      "Giant metallic chrome Bebas/Syne behind speaker with diagonal shine sweep & Z-parallax drift, plus frosted glassmorphic foreground caption card.",
    supportedLayouts: [
      { id: "auto", label: "Auto" },
      { id: "glass_prism", label: "Glass Prism" },
    ],
  },
  {
    id: "editorial-zine-3d",
    name: "Editorial Magazine Cutout",
    subtitle: "Playfair Masthead + Paper Tape",
    badge: "ZINE",
    fonts: ["Playfair Display", "Space Mono"],
    primaryColor: "#DC2626",
    contrastColor: "#FEF9C3",
    creamColor: "#18181B",
    defaultFeather: 3,
    defaultThreshold: 0.52,
    defaultExtrudeDepth: 4,
    defaultOrbitRadius: 280,
    sampleLead: "ISSUE 04",
    sampleHero: "ICONIC",
    sampleBottom: "hand-drawn stroke",
    description:
      "Massive high-fashion Playfair Display Black ivory masthead behind speaker, topped by tilted matte paper-tape strips, crimson brush underlines & Space Mono tags.",
    supportedLayouts: [
      { id: "auto", label: "Auto" },
      { id: "zine_cutout", label: "Zine Cutout" },
    ],
  },
  {
    id: "neon-cyber-glitch-3d",
    name: "Neon Depth Cyber-Glitch",
    subtitle: "RGB Split + Cyber HUD Brackets",
    badge: "CYBER",
    fonts: ["Oswald", "Anton", "Space Mono"],
    primaryColor: "#06B6D4",
    contrastColor: "#FFFFFF",
    creamColor: "#F43F5E",
    defaultFeather: 3,
    defaultThreshold: 0.52,
    defaultExtrudeDepth: 6,
    defaultOrbitRadius: 300,
    sampleLead: "SYSTEM",
    sampleHero: "GLITCH",
    sampleBottom: "[ ACTIVE ]",
    description:
      "Giant condensed Oswald/Anton behind speaker with 3-channel RGB chromatic split & micro glitch slices, plus foreground [ WORD ] HUD brackets and laser sweep.",
    supportedLayouts: [
      { id: "auto", label: "Auto" },
      { id: "cyber_glitch", label: "Cyber Glitch" },
    ],
  },
];

export function getDepthTemplateById(id: string | null | undefined): DepthTemplateDefinition {
  return DEPTH_TEMPLATES.find((t) => t.id === id) ?? DEPTH_TEMPLATES[0];
}
