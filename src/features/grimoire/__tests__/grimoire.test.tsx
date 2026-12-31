import { act, fireEvent, render, screen } from "@testing-library/react";
import { SearchSunLongitude } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { checkGrimoire, checkPage } from "../../../../content/grimoire/check";
import { GrimoireSearch } from "../grimoire-search";
import { getChapter, getChapters, getNeighbours, getPage, toFound } from "../library";
import { precautionLines } from "../precautions";
import { pageSchema } from "../schemas";
import { searchPages } from "../search";
import { TarotGallery } from "../tarot-gallery";

const PAGES = getChapters().flatMap(({ pages }) => pages.map(toFound));
const titles = (query: string) => searchPages(PAGES, query).map(({ title }) => title);

const page = (body: string, risks = "[]") =>
  `export const fiche = { precautions: { risks: ${risks} } };\n<Tradition>a</Tradition>\n${body}\n<Science>b</Science>`;

describe("contrôle des fiches", () => {
  it("les fiches de Bloom sont complètes", () => {
    expect(checkGrimoire()).toEqual([]);
  });

  it("accepte une fiche sans risque", () => {
    expect(checkPage("rituels", page("Écris une intention."))).toEqual([]);
  });

  it.each([
    ["Allume une bougie.", "feu"],
    ["Un peu d'encens.", "feu"],
    ["Une goutte d'huile essentielle.", "huile"],
    ["Prépare une tisane.", "plante"],
    ["Coule-toi un bain.", "bain"],
  ])("« %s » demande les précautions « %s »", (body, risk) => {
    expect(checkPage("rituels", page(body))).toEqual([expect.stringContaining(`« ${risk} »`)]);
    expect(checkPage("rituels", page(body, `["${risk}"]`))).toEqual([]);
  });

  it("exige les précautions de toute plante et de toute pierre", () => {
    expect(checkPage("plantes", page("Une fleur."))).toHaveLength(2);
    expect(checkPage("pierres-cristaux", page("Un caillou."))).toHaveLength(1);
  });

  it("exige de chaque plante une précaution qui lui est propre", () => {
    const plant = page("Une fleur.", '["plante"]');
    expect(checkPage("plantes", plant)).toEqual([expect.stringContaining("propres à la plante")]);
    expect(checkPage("plantes", plant.replace("] } }", '], notes: ["Pique."] } }'))).toEqual([]);
  });

  it("refuse une fiche sans précautions, sans science ou qui promet un effet", () => {
    expect(checkPage("rituels", "<Tradition>a</Tradition>")).toEqual([
      expect.stringContaining("précautions absentes"),
      "bloc <Science> absent",
    ]);
    expect(checkPage("rituels", page("Elle guérit la fatigue."))).toEqual([
      "« guérit » promet un effet",
    ]);
    expect(checkPage("rituels", page("Range-la soigneusement."))).toEqual([]);
  });
});

describe("tarot", () => {
  const cards = getChapter("tarot")!.pages;
  const source = (body: string) =>
    `export const fiche = { card: {}, precautions: { risks: [] } };\n<Tradition>a</Tradition>\n${body}\n<Histoire>On y cherchait des présages.</Histoire>`;

  it("compte 22 arcanes, dans l'ordre du tarot de Marseille, le Mat en dernier", () => {
    expect(
      cards
        .map(({ card }) => card?.number ?? "")
        .join(" ")
        .trim(),
    ).toBe("I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI");
    expect(cards).toHaveLength(22);
    expect(cards.at(-1)?.title).toBe("Le Mat");
    expect(getPage("tarot", "justice")?.card?.number).toBe("VIII");
  });

  it("donne à chaque carte son aquarelle", () => {
    expect(cards.map(({ illustration }) => illustration)).toEqual(
      cards.map(({ slug }) => `tarot-${slug}`),
    );
  });

  it("donne à chaque carte ses mots-clés et sa question, sans doublon", () => {
    const words = cards.flatMap(({ card }) => card!.keywords);
    expect(new Set(words).size).toBe(66);
    expect(new Set(cards.map(({ card }) => card!.question)).size).toBe(22);
  });

  it("demande une histoire et une question, et refuse une prédiction", () => {
    expect(checkPage("tarot", source("Avance à ton rythme."))).toEqual([]);
    expect(checkPage("tarot", source("Un malheur approche."))).toEqual([
      "« malheur » sonne comme une prédiction",
    ]);
    expect(checkPage("tarot", page("Avance."))).toEqual([
      "mots-clés et question absents : `card`",
      "bloc <Histoire> absent",
    ]);
  });

  it("étale les cartes, chacune avec son lien", () => {
    render(<TarotGallery pages={cards} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(22);
    expect(screen.getByRole("link", { name: "L’Arcane sans nom" })).toHaveAttribute(
      "href",
      "/grimoire/tarot/arcane-sans-nom",
    );
  });
});

describe("astrologie", () => {
  const signs = getChapter("astrologie")!.pages;
  const source = (body: string) =>
    `export const fiche = { precautions: { risks: [] } };\n<Tradition>a</Tradition>\n${body}\n<Ciel>On n'y lit aucun destin.</Ciel>`;
  const question = '<Question text="Et toi ?" />';

  it("compte douze signes, du Bélier aux Poissons", () => {
    expect(signs).toHaveLength(12);
    expect(signs[0]?.title).toBe("Bélier");
    expect(signs.at(-1)?.title).toBe("Poissons");
  });

  it("donne à chaque signe son aquarelle", () => {
    expect(signs.map(({ illustration }) => illustration)).toEqual(
      signs.map(({ slug }) => `signe-${slug}`),
    );
  });

  it("donne les dates du ciel, à Paris, les plus fréquentes de 1970 à 2040", () => {
    const day = (date: Date) =>
      new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Europe/Paris",
        day: "numeric",
        month: "long",
      }).format(date);
    const spans = signs.map((_, index) => {
      const entry = (sign: number) => {
        const counts = new Map<string, { count: number; date: Date }>();
        for (let year = 1970; year <= 2040; year++) {
          const { date } = SearchSunLongitude((sign % 12) * 30, new Date(Date.UTC(year, 0)), 370)!;
          const count = (counts.get(day(date))?.count ?? 0) + 1;
          counts.set(day(date), { count, date });
        }
        return [...counts.values()].sort((a, b) => b.count - a.count)[0]!.date;
      };
      const last = new Date(entry(index + 1).getTime() - 24 * 60 * 60 * 1000);
      return `Du ${day(entry(index))} au ${day(last)} environ`;
    });
    expect(signs.map(({ subtitle }) => subtitle.replace(/\s/g, " "))).toEqual(spans);
  });

  it("demande le ciel et une question, et refuse une prédiction", () => {
    expect(checkPage("astrologie", source(question))).toEqual([]);
    expect(checkPage("astrologie", source(`${question} Ton destin t'attend.`))).toEqual([
      "« destin » sonne comme une prédiction",
    ]);
    expect(checkPage("astrologie", page("Avance."))).toEqual([
      "question absente",
      "bloc <Ciel> absent",
    ]);
  });
});

describe("description d'une fiche", () => {
  const info = {
    title: "Sauge",
    subtitle: "Salvia officinalis",
    summary: "Une plante du soleil.",
    tags: ["cuisine", "jardin"],
    precautions: { risks: ["plante"] },
  };

  it("demande des précautions, même vides", () => {
    expect(pageSchema.safeParse(info).success).toBe(true);
    expect(pageSchema.safeParse({ ...info, precautions: { risks: [] } }).success).toBe(true);
    expect(pageSchema.safeParse({ ...info, precautions: undefined }).success).toBe(false);
  });

  it("refuse un risque ou une aquarelle inconnus", () => {
    expect(pageSchema.safeParse({ ...info, precautions: { risks: ["eau"] } }).success).toBe(false);
    expect(pageSchema.safeParse({ ...info, illustration: "sauge-doree" }).success).toBe(false);
  });
});

describe("précautions", () => {
  it("commence par ce qui est propre à la fiche, sans répéter une règle", () => {
    const lines = precautionLines({ risks: ["plante", "huile"], notes: ["Irritante."] });
    expect(lines[0]).toBe("Irritante.");
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.filter((line) => line.includes("avis médical")).length).toBeGreaterThan(0);
  });

  it("le millepertuis prévient d'abord pour la pilule et les médicaments", () => {
    const info = getPage("plantes", "millepertuis")!;
    expect(precautionLines(info.precautions)[0]).toMatch(/pharmacien.*pilule.*médicaments/);
  });

  it("n'affiche rien sans risque", () => {
    expect(precautionLines({ risks: [], notes: [] })).toEqual([]);
  });
});

describe("chapitres", () => {
  it("ne montre que les chapitres remplis", () => {
    expect(getChapters().every(({ pages }) => pages.length > 0)).toBe(true);
    expect(getChapter("voyance")).toBeUndefined();
    expect(getChapter("constructor")).toBeUndefined();
    expect(getPage("pierres-cristaux", "constructor")).toBeUndefined();
  });

  it("chaque fiche a son adresse", () => {
    expect(getPage("pierres-cristaux", "amethyste")?.href).toBe(
      "/grimoire/pierres-cristaux/amethyste",
    );
    expect(new Set(PAGES.map(({ href }) => href)).size).toBe(PAGES.length);
  });
});

describe("recherche", () => {
  it.each([
    ["amethyste", "Améthyste"],
    ["AMÉTHYSTES", "Améthyste"],
    ["œil", "Œil-de-tigre"],
    ["oeil de tigre", "Œil-de-tigre"],
    ["pierre de lune", "Pierre de lune"],
    ["aurore", "Labradorite"],
    ["souci", "Calendula"],
    ["melisse", "Mélisse"],
    ["saint jean", "Millepertuis"],
    ["pleine lune", "Lâcher prise à la pleine lune"],
    ["solstice hiver", "Solstice d’hiver"],
    ["halloween", "Samhain"],
    ["dragon", "Le dragon"],
    ["korrigans", "Lutins et korrigans"],
    ["trefle", "Trèfles et porte-bonheur"],
    ["magicien", "Le Bateleur"],
    ["ermite", "L’Hermite"],
    ["tarot mort", "L’Arcane sans nom"],
    ["roue fortune", "La Roue de Fortune"],
  ])("« %s » trouve d'abord %s", (query, title) => {
    expect(titles(query)[0]).toBe(title);
  });

  it("cherche dans tous les chapitres", () => {
    expect(titles("violettes")).toEqual(["Améthyste", "Lavande"]);
    expect(titles("sommeil")).toEqual(
      expect.arrayContaining(["Le bain du soir", "Améthyste", "Lavande"]),
    );
    expect(titles("amour")).toEqual(expect.arrayContaining(["Quartz rose", "Rose"]));
  });

  it("demande tous les mots, et ne répond rien à presque rien", () => {
    expect(titles("quartz rose")).toContain("Quartz rose");
    expect(titles("rose volcan")).toEqual([]);
    expect(titles(" a ")).toEqual([]);
    expect(titles("pour les")).toEqual([]);
  });

  it("remplace les chapitres par les fiches trouvées, puis les rend", async () => {
    render(<GrimoireSearch pages={PAGES}>Les chapitres</GrimoireSearch>);
    const type = (value: string) =>
      act(async () => fireEvent.change(screen.getByRole("searchbox"), { target: { value } }));

    await type("volcan");
    expect(screen.getByRole("link", { name: "Obsidienne" })).toHaveAttribute(
      "href",
      "/grimoire/pierres-cristaux/obsidienne",
    );
    expect(screen.getByRole("status")).toHaveTextContent("1 fiche trouvée");
    expect(screen.queryByText("Les chapitres")).not.toBeInTheDocument();

    await type("kraken");
    expect(screen.getByRole("heading", { name: "Rien avec ces mots" })).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Effacer/ })));
    expect(screen.getByText("Les chapitres")).toBeInTheDocument();
  });
});

describe("feuilleter un chapitre", () => {
  const around = (slug: string) => {
    const { previous, next } = getNeighbours(getPage("astrologie", slug)!);
    return [previous?.title, next?.title];
  };

  it("suit l'ordre du chapitre, sans boucler", () => {
    expect(around("belier")).toEqual([undefined, "Taureau"]);
    expect(around("lion")).toEqual(["Cancer", "Vierge"]);
    expect(around("poissons")).toEqual(["Verseau", undefined]);
  });
});
