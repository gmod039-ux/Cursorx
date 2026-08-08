/**
 * CursorX theme engine.
 *
 * The application is styled exclusively through a fixed set of semantic CSS
 * custom properties (design tokens). A theme is a data-driven palette that
 * supplies values for every token in both a dark and a light variant. Themes
 * are applied at runtime by writing the resolved tokens as inline custom
 * properties on `document.documentElement`, which lets the UI swap palettes
 * instantly without duplicating a single style rule.
 *
 * Token names intentionally match the Tailwind v4 `@theme` namespace
 * (`--color-bg-950`, `--color-accent-500`, …) so every `bg-*`, `text-*`,
 * `border-*` utility resolves against the active theme automatically.
 */

export type ThemeId =
  | "midnight"
  | "cyberpunk-neon"
  | "tokyo-night"
  | "dracula"
  | "nord"
  | "catppuccin-mocha"
  | "gruvbox-dark"
  | "one-dark-pro"
  | "emerald-forest"
  | "arctic-white"
  | "synthwave"
  | "matrix"
  | "ocean-blue"
  | "obsidian"
  | "sunset-orange";

export type ThemeMode = "dark" | "light" | "system";

export type AccentId =
  | "indigo"
  | "violet"
  | "blue"
  | "cyan"
  | "emerald"
  | "amber"
  | "orange"
  | "rose";

/** Ambient background layer behind the app chrome (preset gradient). */
export type BackgroundPresetId =
  | "none"
  | "midnight-dunes"
  | "aurora"
  | "neon-grid"
  | "ember-wind"
  | "ocean-depth"
  | "violet-storm"
  | "sunset-mesh"
  | "lava-flow";

/** A selectable ambient background preset (independent of the theme palette). */
export interface BackgroundPreset {
  id: BackgroundPresetId;
  name: string;
  /** CSS background stack applied to the root background layer. */
  css: string;
  /** True when the preset is bright — needs a dark scrim for readability. */
  bright: boolean;
}

export const BACKGROUND_PRESETS: Record<BackgroundPresetId, BackgroundPreset> = {
  none: {
    id: "none",
    name: "None (solid)",
    css: "none",
    bright: false,
  },
  "midnight-dunes": {
    id: "midnight-dunes",
    name: "Midnight Dunes",
    css: "radial-gradient(1200px 800px at 15% -10%, rgba(99,102,241,0.28), transparent 60%), radial-gradient(1000px 700px at 110% 20%, rgba(34,211,238,0.16), transparent 55%), radial-gradient(900px 900px at 50% 120%, rgba(139,92,246,0.2), transparent 60%)",
    bright: false,
  },
  aurora: {
    id: "aurora",
    name: "Aurora",
    css: "linear-gradient(140deg, rgba(16,185,129,0.22), rgba(14,165,233,0.14) 45%, rgba(168,85,247,0.2))",
    bright: false,
  },
  "neon-grid": {
    id: "neon-grid",
    name: "Neon Grid",
    css: "radial-gradient(900px 600px at 20% 0%, rgba(217,70,239,0.22), transparent 55%), linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px) 0 0 / 44px 44px, linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px) 0 0 / 44px 44px",
    bright: false,
  },
  "ember-wind": {
    id: "ember-wind",
    name: "Ember Wind",
    css: "linear-gradient(135deg, rgba(249,115,22,0.2), rgba(225,29,72,0.14) 55%, rgba(190,18,60,0.2))",
    bright: false,
  },
  "ocean-depth": {
    id: "ocean-depth",
    name: "Ocean Depth",
    css: "radial-gradient(1100px 800px at 85% -20%, rgba(14,165,233,0.25), transparent 55%), radial-gradient(900px 700px at 0% 100%, rgba(2,132,199,0.18), transparent 55%)",
    bright: false,
  },
  "violet-storm": {
    id: "violet-storm",
    name: "Violet Storm",
    css: "radial-gradient(1200px 900px at 50% -30%, rgba(168,85,247,0.26), transparent 55%), radial-gradient(1000px 800px at 100% 110%, rgba(147,51,234,0.18), transparent 55%)",
    bright: false,
  },
  "sunset-mesh": {
    id: "sunset-mesh",
    name: "Sunset Mesh",
    css: "radial-gradient(1000px 700px at 10% 10%, rgba(251,146,60,0.28), transparent 55%), radial-gradient(1000px 700px at 90% 20%, rgba(236,72,153,0.2), transparent 55%), radial-gradient(1000px 900px at 50% 120%, rgba(76,29,149,0.25), transparent 60%)",
    bright: false,
  },
  "lava-flow": {
    id: "lava-flow",
    name: "Lava Flow",
    css: "linear-gradient(160deg, rgba(239,68,68,0.18), rgba(245,158,11,0.16) 55%, rgba(120,53,15,0.22))",
    bright: false,
  },
};

export function getBackgroundPreset(id: string): BackgroundPreset {
  return BACKGROUND_PRESETS[id as BackgroundPresetId] ?? BACKGROUND_PRESETS.none;
}

/** Every CSS custom property the engine is able to override. */
export interface ThemeTokens {
  bg950: string;
  bg900: string;
  bg850: string;
  bg800: string;
  bg700: string;
  surface: string;
  surfaceHover: string;
  surfaceActive: string;
  borderSubtle: string;
  borderStrong: string;
  fg100: string;
  fg200: string;
  fg300: string;
  fg400: string;
  fg500: string;
  accent300: string;
  accent400: string;
  accent500: string;
  accent600: string;
  accent700: string;
  violetGlow: string;
  cyanGlow: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
}

/** A theme: one visual identity, expressed for both brightness modes. */
export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  /** Featured accent shown on the theme picker card. */
  accent: AccentId;
  dark: ThemeTokens;
  light: ThemeTokens;
}

/** A selectable accent tint that overrides a theme's default accent. */
export interface AccentPreset {
  id: AccentId;
  name: string;
  accent300: string;
  accent400: string;
  accent500: string;
  accent600: string;
  accent700: string;
  violetGlow: string;
  cyanGlow: string;
}

export const ACCENTS: Record<AccentId, AccentPreset> = {
  indigo: {
    id: "indigo",
    name: "Indigo",
    accent300: "#a5b4fc",
    accent400: "#818cf8",
    accent500: "#6366f1",
    accent600: "#4f46e5",
    accent700: "#4338ca",
    violetGlow: "#8b5cf6",
    cyanGlow: "#22d3ee",
  },
  violet: {
    id: "violet",
    name: "Violet",
    accent300: "#c4b5fd",
    accent400: "#a78bfa",
    accent500: "#8b5cf6",
    accent600: "#7c3aed",
    accent700: "#6d28d9",
    violetGlow: "#a855f7",
    cyanGlow: "#e879f9",
  },
  blue: {
    id: "blue",
    name: "Blue",
    accent300: "#93c5fd",
    accent400: "#60a5fa",
    accent500: "#3b82f6",
    accent600: "#2563eb",
    accent700: "#1d4ed8",
    violetGlow: "#6366f1",
    cyanGlow: "#38bdf8",
  },
  cyan: {
    id: "cyan",
    name: "Cyan",
    accent300: "#67e8f9",
    accent400: "#22d3ee",
    accent500: "#06b6d4",
    accent600: "#0891b2",
    accent700: "#0e7490",
    violetGlow: "#22d3ee",
    cyanGlow: "#34d399",
  },
  emerald: {
    id: "emerald",
    name: "Emerald",
    accent300: "#6ee7b7",
    accent400: "#34d399",
    accent500: "#10b981",
    accent600: "#059669",
    accent700: "#047857",
    violetGlow: "#10b981",
    cyanGlow: "#a3e635",
  },
  amber: {
    id: "amber",
    name: "Amber",
    accent300: "#fcd34d",
    accent400: "#fbbf24",
    accent500: "#f59e0b",
    accent600: "#d97706",
    accent700: "#b45309",
    violetGlow: "#f59e0b",
    cyanGlow: "#f97316",
  },
  orange: {
    id: "orange",
    name: "Orange",
    accent300: "#fdba74",
    accent400: "#fb923c",
    accent500: "#f97316",
    accent600: "#ea580c",
    accent700: "#c2410c",
    violetGlow: "#f97316",
    cyanGlow: "#f43f5e",
  },
  rose: {
    id: "rose",
    name: "Rose",
    accent300: "#fda4af",
    accent400: "#fb7185",
    accent500: "#f43f5e",
    accent600: "#e11d48",
    accent700: "#be123c",
    violetGlow: "#f43f5e",
    cyanGlow: "#fb7185",
  },
};

const darkSurface = {
  surface: "rgba(255, 255, 255, 0.04)",
  surfaceHover: "rgba(255, 255, 255, 0.07)",
  surfaceActive: "rgba(255, 255, 255, 0.11)",
};

const lightSurface = {
  surface: "rgba(15, 18, 30, 0.04)",
  surfaceHover: "rgba(15, 18, 30, 0.065)",
  surfaceActive: "rgba(15, 18, 30, 0.1)",
};

const darkBorder = {
  borderSubtle: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.15)",
};

const lightBorder = {
  borderSubtle: "rgba(15, 18, 30, 0.1)",
  borderStrong: "rgba(15, 18, 30, 0.18)",
};

export const THEMES: ThemeDefinition[] = [
  {
    id: "midnight",
    name: "Midnight",
    tagline: "Deep slate with a calm indigo glow",
    accent: "indigo",
    dark: {
      bg950: "#07070b",
      bg900: "#0b0c11",
      bg850: "#101117",
      bg800: "#15161e",
      bg700: "#1c1d27",
      ...darkSurface,
      ...darkBorder,
      fg100: "#f4f5f8",
      fg200: "#d7dae2",
      fg300: "#a6a9b6",
      fg400: "#767a88",
      fg500: "#565a68",
      accent300: "#a5b4fc",
      accent400: "#818cf8",
      accent500: "#6366f1",
      accent600: "#4f46e5",
      accent700: "#4338ca",
      violetGlow: "#8b5cf6",
      cyanGlow: "#22d3ee",
      success: "#34d399",
      warning: "#fbbf24",
      danger: "#f87171",
      info: "#38bdf8",
    },
    light: {
      bg950: "#f7f8fc",
      bg900: "#eff1f7",
      bg850: "#e9ebf3",
      bg800: "#e2e5ee",
      bg700: "#d5d9e6",
      ...lightSurface,
      ...lightBorder,
      fg100: "#171922",
      fg200: "#33353f",
      fg300: "#555966",
      fg400: "#7b7f8d",
      fg500: "#a4a8b5",
      accent300: "#a5b4fc",
      accent400: "#818cf8",
      accent500: "#6366f1",
      accent600: "#4f46e5",
      accent700: "#4338ca",
      violetGlow: "#8b5cf6",
      cyanGlow: "#0891b2",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "cyberpunk-neon",
    name: "Cyberpunk Neon",
    tagline: "Magenta synth over neon-bright black",
    accent: "rose",
    dark: {
      bg950: "#050208",
      bg900: "#0a0612",
      bg850: "#120a1e",
      bg800: "#180e28",
      bg700: "#221434",
      surface: "rgba(255, 255, 255, 0.05)",
      surfaceHover: "rgba(255, 255, 255, 0.08)",
      surfaceActive: "rgba(255, 255, 255, 0.12)",
      borderSubtle: "rgba(255, 255, 255, 0.1)",
      borderStrong: "rgba(255, 255, 255, 0.18)",
      fg100: "#f5f3ff",
      fg200: "#e2d9ff",
      fg300: "#b8a8e0",
      fg400: "#8a7aa8",
      fg500: "#5f4f7d",
      accent300: "#f0abfc",
      accent400: "#e879f9",
      accent500: "#d946ef",
      accent600: "#c026d3",
      accent700: "#a21caf",
      violetGlow: "#d946ef",
      cyanGlow: "#22d3ee",
      success: "#4ade80",
      warning: "#facc15",
      danger: "#fb7185",
      info: "#22d3ee",
    },
    light: {
      bg950: "#faf7ff",
      bg900: "#f3ecff",
      bg850: "#ece2ff",
      bg800: "#e3d6ff",
      bg700: "#d4c0ff",
      surface: "rgba(80, 30, 120, 0.05)",
      surfaceHover: "rgba(80, 30, 120, 0.08)",
      surfaceActive: "rgba(80, 30, 120, 0.12)",
      borderSubtle: "rgba(80, 30, 120, 0.12)",
      borderStrong: "rgba(80, 30, 120, 0.2)",
      fg100: "#1c0f33",
      fg200: "#3a2558",
      fg300: "#5d4280",
      fg400: "#7f5fa5",
      fg500: "#9c7fc4",
      accent300: "#e879f9",
      accent400: "#d946ef",
      accent500: "#c026d3",
      accent600: "#a21caf",
      accent700: "#86198f",
      violetGlow: "#a855f7",
      cyanGlow: "#0891b2",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    tagline: "Blue hour over a night city skyline",
    accent: "blue",
    dark: {
      bg950: "#0a0e1a",
      bg900: "#111628",
      bg850: "#161c33",
      bg800: "#1b223d",
      bg700: "#232c4a",
      ...darkSurface,
      ...darkBorder,
      fg100: "#c0caf5",
      fg200: "#a9b1d6",
      fg300: "#7f87a8",
      fg400: "#565f89",
      fg500: "#3b4261",
      accent300: "#a7c0fd",
      accent400: "#7aa2f7",
      accent500: "#4c7df0",
      accent600: "#2f5fe0",
      accent700: "#2450c4",
      violetGlow: "#bb9af7",
      cyanGlow: "#7dcfff",
      success: "#9ece6a",
      warning: "#e0af68",
      danger: "#f7768e",
      info: "#7dcfff",
    },
    light: {
      bg950: "#eef1f8",
      bg900: "#e2e6f1",
      bg850: "#d4d9ea",
      bg800: "#c6cde3",
      bg700: "#b3bcd8",
      ...lightSurface,
      ...lightBorder,
      fg100: "#1a1b26",
      fg200: "#2e3044",
      fg300: "#4c506a",
      fg400: "#6a6f8c",
      fg500: "#8a8fb0",
      accent300: "#5d8ff6",
      accent400: "#4c7df0",
      accent500: "#2f5fe0",
      accent600: "#2450c4",
      accent700: "#1e40af",
      violetGlow: "#7c3aed",
      cyanGlow: "#0891b2",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "dracula",
    name: "Dracula",
    tagline: "The classic vampire palette",
    accent: "rose",
    dark: {
      bg950: "#12121a",
      bg900: "#1e1e28",
      bg850: "#242433",
      bg800: "#2a2a3a",
      bg700: "#343448",
      ...darkSurface,
      ...darkBorder,
      fg100: "#f8f8f2",
      fg200: "#e2e2d9",
      fg300: "#b8b8ae",
      fg400: "#8a8a84",
      fg500: "#626260",
      accent300: "#ffb8e0",
      accent400: "#ff9ee8",
      accent500: "#ff79c6",
      accent600: "#e64fa5",
      accent700: "#c0428a",
      violetGlow: "#bd93f9",
      cyanGlow: "#8be9fd",
      success: "#50fa7b",
      warning: "#f1fa8c",
      danger: "#ff5555",
      info: "#8be9fd",
    },
    light: {
      bg950: "#f8f8f2",
      bg900: "#efefe6",
      bg850: "#e6e6da",
      bg800: "#dcdccd",
      bg700: "#c9c9b8",
      ...lightSurface,
      ...lightBorder,
      fg100: "#282a36",
      fg200: "#3f4150",
      fg300: "#5f6173",
      fg400: "#82849a",
      fg500: "#9d9fb5",
      accent300: "#e64fa5",
      accent400: "#d13490",
      accent500: "#b32b7c",
      accent600: "#942368",
      accent700: "#7a1c56",
      violetGlow: "#7c3aed",
      cyanGlow: "#0891b2",
      success: "#4d8f2a",
      warning: "#b45309",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "nord",
    name: "Nord",
    tagline: "Cool arctic frost and fjord blues",
    accent: "cyan",
    dark: {
      bg950: "#0f131b",
      bg900: "#171d28",
      bg850: "#1d2431",
      bg800: "#232b3a",
      bg700: "#2e3647",
      ...darkSurface,
      ...darkBorder,
      fg100: "#e5e9f0",
      fg200: "#d8dee9",
      fg300: "#aeb6c6",
      fg400: "#808aa0",
      fg500: "#5d6677",
      accent300: "#88c0d0",
      accent400: "#81a1c1",
      accent500: "#5e81ac",
      accent600: "#4d6d96",
      accent700: "#405d82",
      violetGlow: "#b48ead",
      cyanGlow: "#88c0d0",
      success: "#a3be8c",
      warning: "#ebcb8b",
      danger: "#bf616a",
      info: "#88c0d0",
    },
    light: {
      bg950: "#eceff4",
      bg900: "#e5e9f0",
      bg850: "#d8dee9",
      bg800: "#ccd3e0",
      bg700: "#b9c2d4",
      ...lightSurface,
      ...lightBorder,
      fg100: "#2e3440",
      fg200: "#3b4252",
      fg300: "#434c5e",
      fg400: "#5a6478",
      fg500: "#717b90",
      accent300: "#5e81ac",
      accent400: "#4d6d96",
      accent500: "#405d82",
      accent600: "#354f6d",
      accent700: "#2c425c",
      violetGlow: "#7c3aed",
      cyanGlow: "#0891b2",
      success: "#4d8f2a",
      warning: "#b45309",
      danger: "#bf616a",
      info: "#0284c7",
    },
  },
  {
    id: "catppuccin-mocha",
    name: "Catppuccin Mocha",
    tagline: "Soft, warm latte tones with pastel accents",
    accent: "violet",
    dark: {
      bg950: "#11111b",
      bg900: "#1e1e2e",
      bg850: "#252537",
      bg800: "#2c2c40",
      bg700: "#373749",
      ...darkSurface,
      ...darkBorder,
      fg100: "#cdd6f4",
      fg200: "#bac2de",
      fg300: "#9399b2",
      fg400: "#6c7086",
      fg500: "#585b70",
      accent300: "#c3c9f5",
      accent400: "#b4befe",
      accent500: "#96a5f8",
      accent600: "#7a8ee8",
      accent700: "#6478d0",
      violetGlow: "#cba6f7",
      cyanGlow: "#89dceb",
      success: "#a6e3a1",
      warning: "#f9e2af",
      danger: "#f38ba8",
      info: "#89dceb",
    },
    light: {
      bg950: "#eff1f5",
      bg900: "#e6e9ef",
      bg850: "#dce0e8",
      bg800: "#ccd0da",
      bg700: "#bcc0cc",
      ...lightSurface,
      ...lightBorder,
      fg100: "#4c4f69",
      fg200: "#5c5f77",
      fg300: "#6c6f85",
      fg400: "#7c7f93",
      fg500: "#8c8fa1",
      accent300: "#7a8ee8",
      accent400: "#6478d0",
      accent500: "#5663b8",
      accent600: "#48519e",
      accent700: "#3c4486",
      violetGlow: "#7c3aed",
      cyanGlow: "#0891b2",
      success: "#4d8f2a",
      warning: "#b45309",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "gruvbox-dark",
    name: "Gruvbox Dark",
    tagline: "Retro warm wood, coffee, and amber",
    accent: "amber",
    dark: {
      bg950: "#141613",
      bg900: "#1d2021",
      bg850: "#232625",
      bg800: "#2a2d2a",
      bg700: "#32302f",
      ...darkSurface,
      ...darkBorder,
      fg100: "#ebdbb2",
      fg200: "#d5c4a1",
      fg300: "#bdae93",
      fg400: "#928374",
      fg500: "#665c54",
      accent300: "#fabd2f",
      accent400: "#f4a926",
      accent500: "#d79921",
      accent600: "#b57614",
      accent700: "#97660f",
      violetGlow: "#d3869b",
      cyanGlow: "#83a598",
      success: "#b8bb26",
      warning: "#fabd2f",
      danger: "#fb4934",
      info: "#83a598",
    },
    light: {
      bg950: "#f9f5d7",
      bg900: "#f2e8bc",
      bg850: "#ebdbb2",
      bg800: "#d5c4a1",
      bg700: "#bdae93",
      ...lightSurface,
      ...lightBorder,
      fg100: "#3c3836",
      fg200: "#504945",
      fg300: "#665c54",
      fg400: "#7c6f64",
      fg500: "#928374",
      accent300: "#d79921",
      accent400: "#b57614",
      accent500: "#97660f",
      accent600: "#7d540c",
      accent700: "#664508",
      violetGlow: "#a15c78",
      cyanGlow: "#458588",
      success: "#79740e",
      warning: "#b57614",
      danger: "#9d0006",
      info: "#427b58",
    },
  },
  {
    id: "one-dark-pro",
    name: "One Dark Pro",
    tagline: "The Atom editor classic, refined",
    accent: "blue",
    dark: {
      bg950: "#0b0d11",
      bg900: "#14161a",
      bg850: "#1a1c20",
      bg800: "#202328",
      bg700: "#282c33",
      ...darkSurface,
      ...darkBorder,
      fg100: "#d4d7dc",
      fg200: "#b3b9c5",
      fg300: "#7d8494",
      fg400: "#5b6272",
      fg500: "#454b58",
      accent300: "#61afef",
      accent400: "#4da6e8",
      accent500: "#2e8ed6",
      accent600: "#2276b8",
      accent700: "#1b6095",
      violetGlow: "#c678dd",
      cyanGlow: "#56b6c2",
      success: "#98c379",
      warning: "#e5c07b",
      danger: "#e06c75",
      info: "#56b6c2",
    },
    light: {
      bg950: "#f6f7f9",
      bg900: "#eef0f3",
      bg850: "#e5e7eb",
      bg800: "#dcdfe5",
      bg700: "#cbd0d8",
      ...lightSurface,
      ...lightBorder,
      fg100: "#21252b",
      fg200: "#353b45",
      fg300: "#4f5663",
      fg400: "#6b7382",
      fg500: "#8b92a1",
      accent300: "#4da6e8",
      accent400: "#2e8ed6",
      accent500: "#2276b8",
      accent600: "#1b6095",
      accent700: "#164f7c",
      violetGlow: "#7c3aed",
      cyanGlow: "#0891b2",
      success: "#5c8f2a",
      warning: "#b45309",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "emerald-forest",
    name: "Emerald Forest",
    tagline: "Deep greens under a soft canopy",
    accent: "emerald",
    dark: {
      bg950: "#060b09",
      bg900: "#0c130f",
      bg850: "#101a15",
      bg800: "#16221b",
      bg700: "#1e2e25",
      ...darkSurface,
      ...darkBorder,
      fg100: "#e7f5ec",
      fg200: "#c8e4d3",
      fg300: "#93b8a1",
      fg400: "#62806d",
      fg500: "#455c50",
      accent300: "#6ee7b7",
      accent400: "#34d399",
      accent500: "#10b981",
      accent600: "#059669",
      accent700: "#047857",
      violetGlow: "#2dd4bf",
      cyanGlow: "#a3e635",
      success: "#34d399",
      warning: "#fbbf24",
      danger: "#fb7185",
      info: "#38bdf8",
    },
    light: {
      bg950: "#f4faf6",
      bg900: "#e6f3ec",
      bg850: "#d8ece1",
      bg800: "#c7e2d4",
      bg700: "#b0d4c0",
      ...lightSurface,
      ...lightBorder,
      fg100: "#0f2b1e",
      fg200: "#1e4030",
      fg300: "#35654f",
      fg400: "#55836e",
      fg500: "#759c87",
      accent300: "#34d399",
      accent400: "#10b981",
      accent500: "#059669",
      accent600: "#047857",
      accent700: "#065f46",
      violetGlow: "#0d9488",
      cyanGlow: "#65a30d",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "arctic-white",
    name: "Arctic White",
    tagline: "Clean glacial frost with sky accents",
    accent: "blue",
    dark: {
      bg950: "#0e1116",
      bg900: "#151a21",
      bg850: "#1b212a",
      bg800: "#222934",
      bg700: "#2b3441",
      ...darkSurface,
      ...darkBorder,
      fg100: "#e8edf5",
      fg200: "#c6d0dd",
      fg300: "#93a1b5",
      fg400: "#66748a",
      fg500: "#4b5668",
      accent300: "#7dd3fc",
      accent400: "#38bdf8",
      accent500: "#0ea5e9",
      accent600: "#0284c7",
      accent700: "#0369a1",
      violetGlow: "#818cf8",
      cyanGlow: "#38bdf8",
      success: "#34d399",
      warning: "#fbbf24",
      danger: "#fb7185",
      info: "#38bdf8",
    },
    light: {
      bg950: "#f5f7fa",
      bg900: "#eef2f7",
      bg850: "#e6ecf3",
      bg800: "#dde5ef",
      bg700: "#ccd8e6",
      ...lightSurface,
      ...lightBorder,
      fg100: "#10151d",
      fg200: "#283241",
      fg300: "#45546b",
      fg400: "#66758d",
      fg500: "#8a99af",
      accent300: "#38bdf8",
      accent400: "#0ea5e9",
      accent500: "#0284c7",
      accent600: "#0369a1",
      accent700: "#075985",
      violetGlow: "#6366f1",
      cyanGlow: "#0891b2",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "synthwave",
    name: "Synthwave",
    tagline: "Retro grid sunsets and electric pink",
    accent: "violet",
    dark: {
      bg950: "#0a0616",
      bg900: "#140b2a",
      bg850: "#1c0f38",
      bg800: "#241447",
      bg700: "#2e1a5c",
      surface: "rgba(255, 255, 255, 0.05)",
      surfaceHover: "rgba(255, 255, 255, 0.08)",
      surfaceActive: "rgba(255, 255, 255, 0.12)",
      borderSubtle: "rgba(255, 255, 255, 0.1)",
      borderStrong: "rgba(255, 255, 255, 0.18)",
      fg100: "#f7e9ff",
      fg200: "#e5c8ff",
      fg300: "#b78ae8",
      fg400: "#8a5cc0",
      fg500: "#5f3c92",
      accent300: "#ff71ce",
      accent400: "#ff4fd8",
      accent500: "#f726c2",
      accent600: "#d60da0",
      accent700: "#ad0a84",
      violetGlow: "#9b5cff",
      cyanGlow: "#01cdfe",
      success: "#05d69e",
      warning: "#ffcc00",
      danger: "#ff2965",
      info: "#01cdfe",
    },
    light: {
      bg950: "#f7f0ff",
      bg900: "#eee2ff",
      bg850: "#e5d2ff",
      bg800: "#d9bfff",
      bg700: "#c6a6ff",
      surface: "rgba(120, 40, 190, 0.05)",
      surfaceHover: "rgba(120, 40, 190, 0.08)",
      surfaceActive: "rgba(120, 40, 190, 0.12)",
      borderSubtle: "rgba(120, 40, 190, 0.12)",
      borderStrong: "rgba(120, 40, 190, 0.2)",
      fg100: "#2a0f4e",
      fg200: "#43206e",
      fg300: "#6b3fa0",
      fg400: "#8f62c8",
      fg500: "#ad85e0",
      accent300: "#f726c2",
      accent400: "#d60da0",
      accent500: "#b30a88",
      accent600: "#8f086e",
      accent700: "#730658",
      violetGlow: "#8b5cf6",
      cyanGlow: "#0e7490",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "matrix",
    name: "Matrix",
    tagline: "Digital rain in phosphor green",
    accent: "emerald",
    dark: {
      bg950: "#020603",
      bg900: "#050a06",
      bg850: "#071007",
      bg800: "#091509",
      bg700: "#0c1d0e",
      surface: "rgba(0, 255, 0, 0.04)",
      surfaceHover: "rgba(0, 255, 0, 0.07)",
      surfaceActive: "rgba(0, 255, 0, 0.11)",
      borderSubtle: "rgba(0, 255, 0, 0.1)",
      borderStrong: "rgba(0, 255, 0, 0.18)",
      fg100: "#d8f8d8",
      fg200: "#9fe79f",
      fg300: "#5cc75c",
      fg400: "#2e9e2e",
      fg500: "#1f6b1f",
      accent300: "#7dff7d",
      accent400: "#4dff4d",
      accent500: "#00ff41",
      accent600: "#00cc34",
      accent700: "#00962a",
      violetGlow: "#00ff41",
      cyanGlow: "#00ff9c",
      success: "#00ff41",
      warning: "#eaff00",
      danger: "#ff2965",
      info: "#00d9ff",
    },
    light: {
      bg950: "#f0faf0",
      bg900: "#e2f5e2",
      bg850: "#d2f0d2",
      bg800: "#bfe8bf",
      bg700: "#a3dca3",
      surface: "rgba(0, 120, 0, 0.05)",
      surfaceHover: "rgba(0, 120, 0, 0.08)",
      surfaceActive: "rgba(0, 120, 0, 0.12)",
      borderSubtle: "rgba(0, 120, 0, 0.12)",
      borderStrong: "rgba(0, 120, 0, 0.2)",
      fg100: "#0c2e0c",
      fg200: "#1a4d1a",
      fg300: "#2e6e2e",
      fg400: "#489148",
      fg500: "#66b066",
      accent300: "#00cc34",
      accent400: "#00962a",
      accent500: "#007a22",
      accent600: "#00621c",
      accent700: "#004e17",
      violetGlow: "#65a30d",
      cyanGlow: "#0e7490",
      success: "#15803d",
      warning: "#a16207",
      danger: "#dc2626",
      info: "#0369a1",
    },
  },
  {
    id: "ocean-blue",
    name: "Ocean Blue",
    tagline: "Deep water blues and sea foam",
    accent: "blue",
    dark: {
      bg950: "#04101f",
      bg900: "#081a30",
      bg850: "#0b2140",
      bg800: "#0f2a50",
      bg700: "#153567",
      ...darkSurface,
      ...darkBorder,
      fg100: "#e3ecfa",
      fg200: "#c2d4ef",
      fg300: "#8ba8d6",
      fg400: "#5f7cab",
      fg500: "#476080",
      accent300: "#60a5fa",
      accent400: "#3b82f6",
      accent500: "#2563eb",
      accent600: "#1d4ed8",
      accent700: "#1e40af",
      violetGlow: "#6366f1",
      cyanGlow: "#22d3ee",
      success: "#34d399",
      warning: "#fbbf24",
      danger: "#f87171",
      info: "#38bdf8",
    },
    light: {
      bg950: "#eef6ff",
      bg900: "#e2effd",
      bg850: "#d4e7fb",
      bg800: "#c3dcf8",
      bg700: "#aacbf3",
      ...lightSurface,
      ...lightBorder,
      fg100: "#0b2a4a",
      fg200: "#1c4068",
      fg300: "#35608f",
      fg400: "#5580b3",
      fg500: "#7aa0c9",
      accent300: "#3b82f6",
      accent400: "#2563eb",
      accent500: "#1d4ed8",
      accent600: "#1e40af",
      accent700: "#1e3a8a",
      violetGlow: "#4f46e5",
      cyanGlow: "#0e7490",
      success: "#059669",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "obsidian",
    name: "Obsidian",
    tagline: "Volcanic black with ember accents",
    accent: "amber",
    dark: {
      bg950: "#0a0a0d",
      bg900: "#111114",
      bg850: "#16161a",
      bg800: "#1c1c21",
      bg700: "#24242b",
      ...darkSurface,
      ...darkBorder,
      fg100: "#e8e8ea",
      fg200: "#c9c9ce",
      fg300: "#9b9ba4",
      fg400: "#6e6e79",
      fg500: "#4e4e58",
      accent300: "#ffd28a",
      accent400: "#ffb457",
      accent500: "#f2871f",
      accent600: "#d96a12",
      accent700: "#b3540e",
      violetGlow: "#a06cd5",
      cyanGlow: "#5bbfe8",
      success: "#6bc46d",
      warning: "#e0af68",
      danger: "#e06c75",
      info: "#5bbfe8",
    },
    light: {
      bg950: "#f3f3f5",
      bg900: "#e9e9ec",
      bg850: "#dfdfe4",
      bg800: "#d2d2d9",
      bg700: "#bfbfc8",
      ...lightSurface,
      ...lightBorder,
      fg100: "#17171b",
      fg200: "#2e2e34",
      fg300: "#4c4c55",
      fg400: "#6e6e78",
      fg500: "#90909b",
      accent300: "#f2871f",
      accent400: "#d96a12",
      accent500: "#b3540e",
      accent600: "#924a0b",
      accent700: "#7a3d09",
      violetGlow: "#7c3aed",
      cyanGlow: "#0e7490",
      success: "#4d8f2a",
      warning: "#b45309",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
  {
    id: "sunset-orange",
    name: "Sunset Orange",
    tagline: "Warm dusk glow over a dark coast",
    accent: "orange",
    dark: {
      bg950: "#160707",
      bg900: "#200d0c",
      bg850: "#2a100e",
      bg800: "#351511",
      bg700: "#421c15",
      surface: "rgba(255, 255, 255, 0.05)",
      surfaceHover: "rgba(255, 255, 255, 0.08)",
      surfaceActive: "rgba(255, 255, 255, 0.12)",
      borderSubtle: "rgba(255, 255, 255, 0.09)",
      borderStrong: "rgba(255, 255, 255, 0.16)",
      fg100: "#ffefe3",
      fg200: "#f7d7c4",
      fg300: "#d6a68c",
      fg400: "#a87c64",
      fg500: "#7d5a47",
      accent300: "#fdba74",
      accent400: "#fb923c",
      accent500: "#f97316",
      accent600: "#ea580c",
      accent700: "#c2410c",
      violetGlow: "#fb7185",
      cyanGlow: "#fbbf24",
      success: "#4ade80",
      warning: "#fbbf24",
      danger: "#f87171",
      info: "#38bdf8",
    },
    light: {
      bg950: "#fff5f0",
      bg900: "#ffeadd",
      bg850: "#ffddc8",
      bg800: "#ffcdb0",
      bg700: "#f5b28d",
      surface: "rgba(160, 60, 20, 0.05)",
      surfaceHover: "rgba(160, 60, 20, 0.08)",
      surfaceActive: "rgba(160, 60, 20, 0.12)",
      borderSubtle: "rgba(160, 60, 20, 0.12)",
      borderStrong: "rgba(160, 60, 20, 0.2)",
      fg100: "#40120a",
      fg200: "#5c1e14",
      fg300: "#833020",
      fg400: "#a84a34",
      fg500: "#c96b51",
      accent300: "#fb923c",
      accent400: "#ea580c",
      accent500: "#c2410c",
      accent600: "#9a3a0a",
      accent700: "#7c2d08",
      violetGlow: "#e11d48",
      cyanGlow: "#d97706",
      success: "#15803d",
      warning: "#d97706",
      danger: "#dc2626",
      info: "#0284c7",
    },
  },
];

/** Theme lookup helpers with safe fallbacks. */
export const DEFAULT_THEME: ThemeId = "midnight";
export const DEFAULT_ACCENT: AccentId = "indigo";

export function getTheme(id: string): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function getAccent(id: string): AccentPreset {
  return ACCENTS[id as AccentId] ?? ACCENTS[DEFAULT_ACCENT];
}

function resolveMode(mode: ThemeMode): "dark" | "light" {
  if (mode === "system") {
    return typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }
  return mode;
}

/** Maps a token key to its CSS custom-property name. */
function varName(key: keyof ThemeTokens): string {
  return `--color-${key.replace(/([A-Z])/g, "-$1").toLowerCase()}`;
}

/**
 * Applies the active theme to the document: composes the theme palette, the
 * resolved brightness mode, and the accent tint, then writes every token as
 * an inline custom property on `<html>`. Cheap enough to call on every
 * settings change and on OS theme preference changes.
 */
export function applyTheme(opts: { themeId: string; mode: ThemeMode; accent: AccentId }): void {
  if (typeof document === "undefined") return;
  const theme = getTheme(opts.themeId);
  const mode = resolveMode(opts.mode);
  const palette = mode === "light" ? theme.light : theme.dark;
  const accent = getAccent(opts.accent);

  const merged: ThemeTokens = {
    ...palette,
    accent300: accent.accent300,
    accent400: accent.accent400,
    accent500: accent.accent500,
    accent600: accent.accent600,
    accent700: accent.accent700,
    violetGlow: accent.violetGlow,
    cyanGlow: accent.cyanGlow,
  };

  const root = document.documentElement;
  for (const [key, value] of Object.entries(merged)) {
    root.style.setProperty(varName(key as keyof ThemeTokens), value);
  }
  root.dataset.theme = theme.id;
  root.dataset.themeMode = mode;
  root.style.colorScheme = mode;
}

/**
 * Applies non-palette UI preferences to the document root so global CSS can
 * react to them:
 * - `data-reduced-motion="true"` disables CSS animations via a global rule.
 * - `data-transparency="false"` flattens glass surfaces into solid fills.
 */
export function applyUIPreferences(opts: {
  animationsEnabled: boolean;
  transparencyEnabled: boolean;
}): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.reducedMotion = opts.animationsEnabled ? "false" : "true";
  root.dataset.transparency = opts.transparencyEnabled ? "true" : "false";
}
