import type { MDXContent } from "mdx/types";
import * as intention from "./rituels/poser-une-intention.mdx";
import * as bougie from "./rituels/bougie-d-intention.mdx";
import * as nouvelleLune from "./rituels/nouvelle-lune.mdx";
import * as pleineLune from "./rituels/pleine-lune.mdx";
import * as allegerUnePiece from "./rituels/alleger-une-piece.mdx";
import * as tasseEnSilence from "./rituels/tasse-en-silence.mdx";
import * as bainDuSoir from "./rituels/bain-du-soir.mdx";
import * as lettreDeMerci from "./rituels/lettre-de-merci.mdx";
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
import * as imbolc from "./nature-saisons/imbolc.mdx";
import * as equinoxePrintemps from "./nature-saisons/equinoxe-de-printemps.mdx";
import * as beltaine from "./nature-saisons/beltaine.mdx";
import * as solsticeEte from "./nature-saisons/solstice-d-ete.mdx";
import * as lughnasadh from "./nature-saisons/lughnasadh.mdx";
import * as equinoxeAutomne from "./nature-saisons/equinoxe-d-automne.mdx";
import * as samhain from "./nature-saisons/samhain.mdx";
import * as solsticeHiver from "./nature-saisons/solstice-d-hiver.mdx";
import * as fees from "./magie-folklore/fees.mdx";
import * as lutins from "./magie-folklore/lutins-et-korrigans.mdx";
import * as melusine from "./magie-folklore/melusine.mdx";
import * as dragon from "./magie-folklore/dragon.mdx";
import * as licorne from "./magie-folklore/licorne.mdx";
import * as sorcieres from "./magie-folklore/sorcieres.mdx";
import * as chatNoir from "./magie-folklore/chat-noir.mdx";
import * as porteBonheur from "./magie-folklore/porte-bonheur.mdx";
import * as belier from "./astrologie/belier.mdx";
import * as taureau from "./astrologie/taureau.mdx";
import * as gemeaux from "./astrologie/gemeaux.mdx";
import * as cancer from "./astrologie/cancer.mdx";
import * as lion from "./astrologie/lion.mdx";
import * as vierge from "./astrologie/vierge.mdx";
import * as balance from "./astrologie/balance.mdx";
import * as scorpion from "./astrologie/scorpion.mdx";
import * as sagittaire from "./astrologie/sagittaire.mdx";
import * as capricorne from "./astrologie/capricorne.mdx";
import * as verseau from "./astrologie/verseau.mdx";
import * as poissons from "./astrologie/poissons.mdx";
import * as tarotBateleur from "./tarot/bateleur.mdx";
import * as tarotPapesse from "./tarot/papesse.mdx";
import * as tarotImperatrice from "./tarot/imperatrice.mdx";
import * as tarotEmpereur from "./tarot/empereur.mdx";
import * as tarotPape from "./tarot/pape.mdx";
import * as tarotAmoureux from "./tarot/amoureux.mdx";
import * as tarotChariot from "./tarot/chariot.mdx";
import * as tarotJustice from "./tarot/justice.mdx";
import * as tarotHermite from "./tarot/hermite.mdx";
import * as tarotRoueDeFortune from "./tarot/roue-de-fortune.mdx";
import * as tarotForce from "./tarot/force.mdx";
import * as tarotPendu from "./tarot/pendu.mdx";
import * as tarotArcaneSansNom from "./tarot/arcane-sans-nom.mdx";
import * as tarotTemperance from "./tarot/temperance.mdx";
import * as tarotDiable from "./tarot/diable.mdx";
import * as tarotMaisonDieu from "./tarot/maison-dieu.mdx";
import * as tarotEtoile from "./tarot/etoile.mdx";
import * as tarotLune from "./tarot/lune.mdx";
import * as tarotSoleil from "./tarot/soleil.mdx";
import * as tarotJugement from "./tarot/jugement.mdx";
import * as tarotMonde from "./tarot/monde.mdx";
import * as tarotMat from "./tarot/mat.mdx";

type PageFile = { default: MDXContent; fiche: unknown };

/** Toutes les fiches, par chapitre et dans l'ordre d'affichage. La clé est l'adresse de la fiche. */
export const pages: Record<string, Record<string, PageFile>> = {
  rituels: {
    "poser-une-intention": intention,
    "bougie-d-intention": bougie,
    "nouvelle-lune": nouvelleLune,
    "pleine-lune": pleineLune,
    "alleger-une-piece": allegerUnePiece,
    "tasse-en-silence": tasseEnSilence,
    "bain-du-soir": bainDuSoir,
    "lettre-de-merci": lettreDeMerci,
  },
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
  "nature-saisons": {
    imbolc,
    "equinoxe-de-printemps": equinoxePrintemps,
    beltaine,
    "solstice-d-ete": solsticeEte,
    lughnasadh,
    "equinoxe-d-automne": equinoxeAutomne,
    samhain,
    "solstice-d-hiver": solsticeHiver,
  },
  "magie-folklore": {
    fees,
    "lutins-et-korrigans": lutins,
    melusine,
    dragon,
    licorne,
    sorcieres,
    "chat-noir": chatNoir,
    "porte-bonheur": porteBonheur,
  },
  astrologie: {
    belier,
    taureau,
    gemeaux,
    cancer,
    lion,
    vierge,
    balance,
    scorpion,
    sagittaire,
    capricorne,
    verseau,
    poissons,
  },
  tarot: {
    bateleur: tarotBateleur,
    papesse: tarotPapesse,
    imperatrice: tarotImperatrice,
    empereur: tarotEmpereur,
    pape: tarotPape,
    amoureux: tarotAmoureux,
    chariot: tarotChariot,
    justice: tarotJustice,
    hermite: tarotHermite,
    "roue-de-fortune": tarotRoueDeFortune,
    force: tarotForce,
    pendu: tarotPendu,
    "arcane-sans-nom": tarotArcaneSansNom,
    temperance: tarotTemperance,
    diable: tarotDiable,
    "maison-dieu": tarotMaisonDieu,
    etoile: tarotEtoile,
    lune: tarotLune,
    soleil: tarotSoleil,
    jugement: tarotJugement,
    monde: tarotMonde,
    mat: tarotMat,
  },
};
