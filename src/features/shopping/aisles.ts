import { foldKeyword } from "@/features/journal/keywords";

/** Dans l'ordre d'un magasin : c'est aussi celui de la liste. */
export const AISLES = [
  "fruits_legumes",
  "boulangerie",
  "frais",
  "viandes_poissons",
  "epicerie",
  "surgeles",
  "boissons",
  "hygiene",
  "entretien",
  "autre",
] as const;
export type Aisle = (typeof AISLES)[number];

export const AISLE_LABELS: Record<Aisle, string> = {
  fruits_legumes: "Fruits et légumes",
  boulangerie: "Boulangerie",
  frais: "Crèmerie et frais",
  viandes_poissons: "Viandes et poissons",
  epicerie: "Épicerie",
  surgeles: "Surgelés",
  boissons: "Boissons",
  hygiene: "Hygiène et beauté",
  entretien: "Entretien",
  autre: "Autre",
};

/** Mots qui désignent un rayon, sans accents. Le pluriel est retiré des deux côtés. */
const WORDS: Partial<Record<Aisle, string>> = {
  fruits_legumes:
    "fruit, legume, abricot, ail, ananas, artichaut, asperge, aubergine, avocat, banane, basilic, betterave, blette, brocoli, butternut, carotte, celeri, cerise, champignon, chou, chou fleur, ciboulette, citron, clementine, concombre, coriandre, courge, courgette, echalote, endive, epinard, fenouil, figue, fraise, framboise, gingembre, grenade, haricot vert, herbe, kiwi, laitue, mache, mandarine, mangue, melon, menthe, myrtille, navet, oignon, orange, pamplemousse, panais, pasteque, patate, peche, persil, poire, poireau, poivron, pomme, pomme de terre, potiron, potimarron, prune, radis, raisin, rhubarbe, romarin, roquette, rutabaga, salade, thym, tomate, topinambour",
  boulangerie:
    "pain, pain de mie, pain au chocolat, baguette, brioche, croissant, viennoiserie, tarte, gateau, galette des rois, pain burger, pain pita, tortilla, wrap",
  frais:
    "beurre, creme, creme fraiche, creme liquide, creme dessert, comte, emmental, feta, fromage, fromage blanc, fromage rape, chevre, gruyere, houmous, lait, margarine, mascarpone, mozzarella, oeuf, parmesan, pate brisee, pate feuilletee, pate sablee, pate a pizza, petit suisse, raclette, reblochon, ricotta, roquefort, skyr, tofu, yaourt, faisselle, gnocchi, pate fraiche, ravioli, burrata, halloumi",
  viandes_poissons:
    "agneau, bacon, bavette, boeuf, boudin, cabillaud, canard, chipolata, chorizo, colin, crevette, dinde, entrecote, escalope, gambas, jambon, lardon, lieu, maquereau, merguez, moule, poisson, porc, poulet, roti, saucisse, saucisson, saumon, sole, steak, surimi, truite, veau, viande, viande hachee, volaille",
  epicerie:
    "amande, avoine, biscuit, bouillon, boulgour, cacahuete, cacao, cannelle, cereale, chips, chocolat, compote, confiture, conserve, coulis, couscous, cumin, curcuma, curry, epice, farine, flocon, gateau aperitif, granola, haricot rouge, haricot blanc, huile, ketchup, lait d amande, lait de coco, lait de soja, lait d avoine, lentille, levure, maizena, mais, mayonnaise, miel, moutarde, noisette, noix, nouille, olive, origan, paprika, pate, pate a tartiner, pesto, pois chiche, poivre, polenta, quinoa, riz, sauce, sel, semoule, sesame, sirop d erable, spaghetti, sucre, tagliatelle, thon, vanille, vinaigre, beurre de cacahuete, creme de coco, creme de marron, pain d epice, bonbon, chapelure, pignon, cornichon, tomate pelee, concentre de tomate, tomate sechee",
  surgeles: "surgele, glace, glacon, sorbet, frite, poisson pane, legume surgele",
  boissons:
    "boisson, biere, cafe, capsule, champagne, cidre, cola, eau, infusion, jus, kombucha, limonade, sirop, soda, the, tisane, vin, chocolat en poudre",
  hygiene:
    "apres shampoing, brosse a dent, coton, creme solaire, creme hydratante, creme de jour, creme de nuit, creme main, deodorant, dentifrice, demaquillant, eau micellaire, fil dentaire, gel douche, lait corporel, lingette, maquillage, masque, mouchoir, papier toilette, parfum, pansement, rasoir, savon, serviette hygienique, shampoing, shampooing, tampon, vernis, huile de massage, lait demaquillant, savon noir",
  entretien:
    "adoucissant, ampoule, assouplissant, eau de javel, eponge, essuie tout, lave vitre, lessive, liquide vaisselle, nettoyant, papier aluminium, papier cuisson, pastille lave vaisselle, pierre d argile, pile, sac poubelle, sac congelation, sel lave vaisselle, vinaigre menager, vinaigre blanc, bicarbonate, bougie, film alimentaire, litiere, produit vaisselle",
};

/** « 300g de Pâtes » → « 300 g de pate » : sans accents, ni ponctuation, ni pluriel. */
function normalize(text: string): string {
  return foldKeyword(text)
    .replace(/(\d)([a-z])/g, "$1 $2")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 ? word.replace(/[sx]$/, "") : word))
    .join(" ");
}

const RULES = Object.entries(WORDS).flatMap(([aisle, words]) =>
  words.split(", ").map((word) => ({ aisle: aisle as Aisle, word: ` ${normalize(word)} ` })),
);

/**
 * Rayon proposé d'après le nom. Le premier mot reconnu l'emporte, c'est lui qui dit de quoi on
 * parle (« jus d'orange ») ; à la même place, le plus précis (« crème solaire »).
 */
export function suggestAisle(label: string): Aisle {
  const text = ` ${normalize(label)} `;
  let best: { aisle: Aisle; at: number; length: number } | null = null;
  for (const { aisle, word } of RULES) {
    const at = text.indexOf(word);
    if (at < 0) continue;
    if (!best || at < best.at || (at === best.at && word.length > best.length)) {
      best = { aisle, at, length: word.length };
    }
  }
  return best?.aisle ?? "autre";
}

const SPOON = /\b(cuillere|c) a (soupe|cafe)\b/g;
const QUANTITY = new Set(
  "g kg mg ml cl dl l gramme kilo litre cuillere sachet paquet boite bouteille pot tranche gousse pincee botte brin verre un une de d du le la les petit petite grand grande gros grosse".split(
    " ",
  ),
);

/** Ce dont on parle, sans la quantité : « 2 citrons » et « Citron » sont le même article. */
export function itemKey(label: string): string {
  const words = normalize(label).replace(SPOON, "").split(" ").filter(Boolean);
  const start = words.findIndex((word) => !/^\d/.test(word) && !QUANTITY.has(word));
  return words.slice(Math.max(start, 0)).join(" ");
}
