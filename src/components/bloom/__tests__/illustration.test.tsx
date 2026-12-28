import { existsSync } from "node:fs";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import illustrations from "@/lib/illustrations.json";
import { Illustration } from "../illustration";

/** Aquarelles rendues : fichier, classes de thème et chargement. */
function pictures(ui: React.ReactElement) {
  const { container } = render(ui);
  return [...container.querySelectorAll("img")].map((image) => ({
    file: image.getAttribute("src")!.replace(/^\/illustrations\/|\.webp$/g, ""),
    theme: [...image.classList].filter((name) => /hidden|:/.test(name)).join(" "),
    loading: image.getAttribute("loading"),
  }));
}

describe("Illustration", () => {
  it("prend sa version de nuit quand elle existe", () => {
    expect(pictures(<Illustration name="routine-matin" />)).toEqual([
      { file: "routine-matin", theme: "dark:hidden", loading: "lazy" },
      { file: "routine-matin-nuit", theme: "hidden dark:block", loading: "lazy" },
    ]);
  });

  it("suit les trois thèmes quand la carte le demande", () => {
    const themes = { garden: "jardin-chaumiere", night: "jardin-nocturne" } as const;
    expect(
      pictures(<Illustration name="jardin-fleurs" themes={themes} />).map(({ file, theme }) => [
        file,
        theme,
      ]),
    ).toEqual([
      ["jardin-fleurs", "garden:hidden dark:hidden"],
      ["jardin-chaumiere", "dark:brightness-75 hidden garden:block"],
      ["jardin-nocturne", "hidden dark:block"],
    ]);
  });

  it("ne télécharge pas l'image d'un autre thème, même en tête d'écran", () => {
    const loading = pictures(<Illustration name="routine-soir" priority />);
    expect(loading.map((image) => image.loading)).toEqual(["lazy", "lazy"]);
  });

  it("charge tout de suite une image unique en tête d'écran", () => {
    expect(pictures(<Illustration name="connexion-ciel" priority />)).toEqual([
      { file: "connexion-ciel", theme: "", loading: "eager" },
    ]);
  });

  it("adoucit la nuit une aquarelle claire sans version de nuit", () => {
    expect(pictures(<Illustration name="lettre" />)[0]!.theme).toBe("dark:brightness-75");
  });

  it("propose la vignette d'une planche du grimoire, adoucie la nuit", () => {
    const { container } = render(<Illustration name="citrine" sizes="56px" />);
    const image = container.querySelector("img")!;
    expect(image.getAttribute("srcset")).toMatch(
      /^\/illustrations\/citrine-200\.webp 200w, \/illustrations\/citrine\.webp \d+w$/,
    );
    expect(image).toHaveClass("dark:brightness-75");
  });

  it("a tous ses fichiers, et un original pour chaque version de nuit", () => {
    for (const [name, { width, ...rest }] of Object.entries(illustrations)) {
      expect(Object.keys(illustrations)).toContain(name.replace(/-nuit$/, ""));
      const files = [name];
      if (width > 800) files.push(`${name}-800`);
      if ("plate" in rest) files.push(`${name}-200`);
      for (const file of files) {
        expect(existsSync(`public/illustrations/${file}.avif`), file).toBe(true);
        expect(existsSync(`public/illustrations/${file}.webp`), file).toBe(true);
      }
    }
  });
});
