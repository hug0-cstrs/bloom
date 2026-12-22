import { z } from "zod";

// La CSP interdit eval : sans ce réglage, Zod teste `new Function` à la création de
// chaque schéma d'objet, et le navigateur signale une violation de la CSP. Exécuté avant
// l'hydratation, donc avant le premier schéma créé côté navigateur.
z.config({ jitless: true });
