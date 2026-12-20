export const THEME_IDS = ["clair-de-lune", "jardin-enchante", "nuit-etoilee"] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const THEMES: { id: ThemeId; label: string; themeColor: string }[] = [
  { id: "clair-de-lune", label: "Clair de lune", themeColor: "#f8f5ee" },
  { id: "jardin-enchante", label: "Jardin enchanté", themeColor: "#fbf6ef" },
  { id: "nuit-etoilee", label: "Nuit étoilée", themeColor: "#141b2d" },
];

export const DEFAULT_THEME: ThemeId = "clair-de-lune";

export function toThemeId(value: unknown): ThemeId {
  return THEME_IDS.find((id) => id === value) ?? DEFAULT_THEME;
}

/** Couleur de la barre d'état du téléphone. */
export function themeColor(theme: ThemeId): string | undefined {
  return THEMES.find(({ id }) => id === theme)?.themeColor;
}

/** Applique un thème à la page affichée, sans attendre le serveur. */
export function showTheme(theme: ThemeId) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", themeColor(theme) ?? "");
}
