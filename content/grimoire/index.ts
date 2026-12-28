import type { MDXContent } from "mdx/types";
import * as amethyste from "./pierres-cristaux/amethyste.mdx";
import * as quartzRose from "./pierres-cristaux/quartz-rose.mdx";
import * as cristalDeRoche from "./pierres-cristaux/cristal-de-roche.mdx";
import * as citrine from "./pierres-cristaux/citrine.mdx";
import * as oeilDeTigre from "./pierres-cristaux/oeil-de-tigre.mdx";
import * as labradorite from "./pierres-cristaux/labradorite.mdx";
import * as pierreDeLune from "./pierres-cristaux/pierre-de-lune.mdx";
import * as lapisLazuli from "./pierres-cristaux/lapis-lazuli.mdx";
import * as cornaline from "./pierres-cristaux/cornaline.mdx";
import * as obsidienne from "./pierres-cristaux/obsidienne.mdx";
import * as turquoise from "./pierres-cristaux/turquoise.mdx";
import * as selenite from "./pierres-cristaux/selenite.mdx";
import * as lavande from "./plantes/lavande.mdx";
import * as camomille from "./plantes/camomille.mdx";
import * as menthe from "./plantes/menthe.mdx";
import * as romarin from "./plantes/romarin.mdx";
import * as sauge from "./plantes/sauge.mdx";
import * as rose from "./plantes/rose.mdx";
import * as calendula from "./plantes/calendula.mdx";
import * as tilleul from "./plantes/tilleul.mdx";
import * as melisse from "./plantes/melisse.mdx";
import * as thym from "./plantes/thym.mdx";
import * as ortie from "./plantes/ortie.mdx";
import * as millepertuis from "./plantes/millepertuis.mdx";

type PageFile = { default: MDXContent; fiche: unknown };

/** Toutes les fiches, par chapitre et dans l'ordre d'affichage. La clé est l'adresse de la fiche. */
export const pages: Record<string, Record<string, PageFile>> = {
  "pierres-cristaux": {
    amethyste,
    "quartz-rose": quartzRose,
    "cristal-de-roche": cristalDeRoche,
    citrine,
    "oeil-de-tigre": oeilDeTigre,
    labradorite,
    "pierre-de-lune": pierreDeLune,
    "lapis-lazuli": lapisLazuli,
    cornaline,
    obsidienne,
    turquoise,
    selenite,
  },
  plantes: {
    lavande,
    camomille,
    menthe,
    romarin,
    sauge,
    rose,
    calendula,
    tilleul,
    melisse,
    thym,
    ortie,
    millepertuis,
  },
};
