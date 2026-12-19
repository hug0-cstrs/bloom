import { describe, expect, it } from "vitest";
import { fr } from "../typography";

// "~" représente l'espace insécable, "_" l'espace insécable fine.
const visible = (text: string) => text.replaceAll("\u00A0", "~").replaceAll("\u202F", "_");

describe("fr", () => {
  it.each([
    ["Prête ?", "Prête_?"],
    ["Bravo!", "Bravo_!"],
    ["Vraiment ?!", "Vraiment_?!"],
    ["Eau ; sommeil", "Eau_; sommeil"],
    ["Aujourd'hui : 3 priorités", "Aujourd’hui~: 3 priorités"],
    ['Routine "Matin doux" terminée', "Routine «~Matin doux~» terminée"],
    ["« Pluie » ?", "«~Pluie~»_?"],
    ["On respire...", "On respire…"],
    ["À 21 h 30, 80 % du jardin", "À 21~h~30, 80~% du jardin"],
    ["20 min de marche", "20~min de marche"],
  ])("%s", (input, expected) => {
    expect(visible(fr(input))).toBe(expected);
  });

  it.each([
    "21:30",
    "https://bloom.app/suivi?vue=mois&jour=2",
    "Bonsoir Laëthitia 🌙",
    "Il y a 3 habitudes",
    "",
  ])("laisse « %s » intact", (text) => {
    expect(fr(text)).toBe(text);
  });

  it("donne le même résultat appliquée deux fois", () => {
    const once = fr(`"L'eau" : 3 verres à 21 h 30... encore un ?`);
    expect(fr(once)).toBe(once);
  });
});
