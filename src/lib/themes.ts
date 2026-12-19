export const THEMES = [
  { id: "clair-de-lune", label: "Clair de lune", themeColor: "#f8f5ee" },
  { id: "jardin-enchante", label: "Jardin enchanté", themeColor: "#fbf6ef" },
  { id: "nuit-etoilee", label: "Nuit étoilée", themeColor: "#141b2d" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "clair-de-lune";
