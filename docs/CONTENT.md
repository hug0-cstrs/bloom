# Bloom — Contenus et ton

## 1. Voix

Bloom parle comme **une amie bienveillante un peu magicienne** : douce, poétique par touches, toujours claire.

| Bloom est… | Bloom n'est pas… |
|---|---|
| chaleureuse, encourageante | infantilisante, mièvre |
| poétique par petites touches | ésotérique au point d'être obscure |
| claire et concrète | vague (« Oups, quelque chose s'est mal passé ») |
| déculpabilisante | moralisatrice, insistante |

- **Tutoiement** toujours.
- **Phrases courtes.** Un bouton = un verbe (« Ajouter », « Reprendre », « Enregistrer »).
- **Emojis** : rares, et seulement dans les titres festifs ou les salutations (✨ 🌙 🌸 🕯️). Jamais dans les boutons ni dans les messages d'erreur.
- **Écriture inclusive** : non nécessaire, l'app s'adresse à Laëthitia (accords au féminin : « prête », « connectée »).

## 2. Typographie française

- Espace **insécable fine** (`\u202F`) avant `; ! ?`, et insécable (`\u00A0`) avant `:` et à l'intérieur des guillemets `« … »`.
- Guillemets français `« »`, apostrophe typographique `'`, points de suspension `…` (un seul caractère).
- Dates : « mardi 14 avril », « 14 avr. » en version courte. Heures au format 24 h : « 21 h 30 » dans le texte, « 21:30 » dans les champs.
- Nombres : `Intl.NumberFormat("fr-FR")` (« 1 250 », « 7,5 »).
- Pas de majuscule après les deux-points, ni aux jours et aux mois.

Un helper `lib/typography.ts` (`fr()`) applique ces règles aux textes dynamiques.

## 3. Microcopie de référence

**Salutations**
- 5 h–12 h : « Bonjour Laëthitia ✨ »
- 12 h–18 h : « Bel après-midi, Laëthitia »
- 18 h–23 h : « Bonsoir Laëthitia 🌙 »
- 23 h–5 h : « Douce nuit, Laëthitia »

**États vides**
- Priorités : « Aucune priorité pour aujourd'hui. Et si tu en choisissais une ? »
- Habitudes : « Ton jardin attend ses premières graines. » → « Créer une habitude »
- Journal : « Ta première page t'attend. » → « Écrire une page » ; favoris : « Pas encore de favori »
- Planning : « Journée libre comme l'air. »

**Réussites**
- Habitude du jour complète : « Bien joué, ton jardin grandit 🌱 », ou « La fleur du jour est éclose 🌸 » quand la journée l'est
- Tap sur un rituel : la ligne « Touche pour ajouter, appuie longtemps pour corriger. » devient « Hydratation : 4/8 verres » + « Annuler »
- Détail d'un rituel : « Terminé » ferme, chaque + ou − étant déjà enregistré ; « J'ai atteint mon objectif » complète d'un coup, puis laisse place à « Objectif du jour atteint »
- Routine terminée : « Accomplie. Belle nuit à toi. » (le matin : « Belle journée à toi. »), sous le nom de la routine
- Série : « 7 jours d'affilée, ta constellation s'agrandit. »

**Journal** (débuts de phrase, un par type, dans `features/journal/entry-types.ts` ; une photo s'« ajoute » et se « retire », une page se « supprime »)
- Écrits à la première personne, sans accord de genre : « Cette nuit, j'ai rêvé… », « Une chose que j'ai bien faite… »
- Titre : « Donne un titre à ta page » (facultatif)
- État : « Enregistrement… », « Enregistré », « Hors connexion : gardée sur cet appareil. »
- Recherche : « Un mot, un prénom, un rêve… » ; sans résultat : « Rien avec ces mots »
- Verrou : « Ton journal est fermé » → « Ouvrir mon journal ». On dit « fermé » ou « ouvert », jamais « privé » (D39)
- Face ID : « Ouvrir avec Face ID » (iPhone), « avec mon empreinte » (Android), « avec cet appareil » (ailleurs). Jamais « passkey », « clé » ni « biométrie »
- Mots-clés : « Ajouter un mot-clé », puis « Mot-clé : forêt » au-dessus de ses pages
- Jour sans page : « Aucune page ce jour-là. Certains jours se vivent sans s'écrire. »
- Suppression : « Page supprimée. » + « Annuler », en tête de liste

**Univers** (un « monde intérieur », jamais une catégorie)
- Départ : « Clean Girl », « Gym Girl », « Wellness », « Magie », « Nature », chacun avec sa phrase d'ambiance ; tout se renomme
- Carte : « 2 routines · 12 inspirations », ou « À composer »
- Aucun univers : « Ton premier univers t'attend »
- Univers vide : « Cet univers n'attend que toi », puis « Composer cet univers »
- Habitude non prévue ce jour-là : « Au repos aujourd'hui : Sport. », jamais « manquée »
- Suppression : « Tes routines, tes habitudes et tes inspirations restent : seul cet espace disparaît. »

**Inspiration** (une « image » s'« ajoute » et se « supprime », jamais « photo » ni « fichier »)
- Sous le titre : « Tout ce qui te fait rêver, au même endroit »
- Rien encore : « Tes images à rêver », puis « Ajouter des images » et « Écrire une citation »
- Onglets : « Moodboards », « Citations », « Favoris » ; aucune citation : « Tes mots à garder »
- Citation : Bloom pose les guillemets, l'auteur est facultatif (« De qui ? »)
- Feuille d'actions : « Ajouter aux favoris », « Ranger dans un univers », « Mettre en couverture », « Partager », « Supprimer »
- Univers affiché : « Ce que tu ajoutes ici rejoint « Magie ». » ; vide : « Cet univers attend ses images »
- Suppression : « Image supprimée. » ou « Citation supprimée. » + « Annuler », en haut de l'écran
- Place : « Il te reste 12 places sur 500. » à partir de 50, puis « Ton mur est complet : 500 inspirations. »

**Jardin** (jamais de fleur « ratée » ni « manquée » : un bouton attend)
- « 5 jours éclos · 2 bourgeons » ; « Encore 2 habitudes et la fleur du jour s'ouvrira. »
- Jour sans habitude : « Rien de prévu aujourd'hui : ton jardin se repose. »
- Semaine vide : « Cette semaine, tout peut encore fleurir »

**Bilan de la semaine** (ce qui n'est pas noté disparaît, rien n'est « manquant »)
- Carte du dimanche : « Ta semaine se raconte »
- Ciel : « Le plus souvent : éclaircie », ou « Un ciel changeant »
- Aucune habitude tenue : « Une semaine à ton rythme » ; rien de noté : « Une page encore blanche »
- Image : « Garder en image », avec ce qu'elle montre et « Jamais ton journal. »

**Séances** (jamais « entraînement » ni « performance »)
- Sous le titre : « Chacune compte, même la plus courte » ; aucune : « Ta première séance t'attend »
- Ressenti : « Rude », « Exigeante », « Juste bien », « Légère », « Pleine d'élan »
- Rappel : « Dernière fois, le 14 avril : 3 × 10 à 40 kg », puis « Reprendre »

**Maison**
- Sous le titre : « Une semaine qui se prépare en douceur »
- Repas libre : « Un plat, des restes, un dîner dehors : écris ce que tu veux. »
- Aucune recette : « Ton carnet de cuisine est vide »
- Courses : « Tout ce qu'il te faut, rayon par rayon » ; liste vide : « Rien à acheter » ; tout est coché : « Tout est pris »
- Ménage : « Ta maison, à ton rythme » ; « C'est le moment », « Plus tard », « vers le 10 janvier », jamais « en retard » ; aucune tâche : « Une maison légère » ; rien à faire : « Rien à faire en ce moment. Profite de ta maison. »

**Hors connexion**
- Bandeau : « Hors connexion · dernière mise à jour à 8 h 12 », « le 26 décembre à 18 h » un autre jour ; bouton « Réessayer »
- Gestes en attente : « 1 geste gardé, envoyé au retour du réseau », « 3 gestes gardés, envoyés… ». Réseau présent mais muet : « Connexion difficile »
- Copie d'un autre jour : « Cette page est celle d'un autre jour. Tu pourras y noter au retour du réseau. »
- Autres écrans : « La magie est en pause ☾ », puis « Voir ma journée » et « Voir mes courses »

**Grimoire** (des « chapitres » et des « fiches »)
- Accueil : « Bibliothèque nocturne » ; recherche : « Une pierre, une envie… » ; sans résultat : « Rien avec ces mots »
- Fiche : « Dans la tradition », « Usages symboliques », « Côté science », « En toute sécurité », « Ma note » (« Un souvenir, une envie, une idée… »)
- Accueil, sous les chapitres : « Mes marque-pages », « Mes notes »

**Sunday Reset** (guidé, jamais pressé)
- Carte : « Prépare une semaine toute neuve », puis « À reprendre : Ménage express »
- Semaine à venir : « Rien de prévu » pour un jour libre, « À planifier » pour les tâches sans date
- Intentions : « Cette semaine, j'ai envie de… », « Quelques mots suffisent, ils seront gardés dans ton journal. »
- Journal fermé, page déjà écrite : « Tes intentions sont déjà dans ton journal. Ouvre-le pour les relire ou les compléter. »

**Série interrompue** (jamais de reproche)
- « Nouveau départ aujourd'hui. Ton jardin garde toutes ses fleurs. »

**Erreurs**
- Réseau : « Pas de connexion pour le moment. On réessaie dès qu'elle revient. »
- Enregistrement : « Ça n'a pas pu être enregistré. Réessaie dans un instant. »
- Session : « Ta session a expiré, reconnecte-toi. »
- Jamais de code technique ni de message anglais visible.

**Confirmations destructives**
- « Supprimer cette routine ? Ses étapes seront supprimées aussi. » → « Supprimer » / « Annuler »

## 4. Notifications

- **Titre ≤ 30 caractères, corps ≤ 80.** Pas de donnée intime (jamais d'extrait de journal ni d'humeur).
- Un seul emoji maximum, en fin de titre.

| Rappel | Titre | Corps |
|---|---|---|
| Routine du matin | « Ta routine du matin ☀️ » | « 6 étapes douces pour bien commencer. » |
| Routine du soir | « Moment cocooning 🌙 » | « Ta routine du soir t'attend. » |
| Hydratation | « Une gorgée de magie 💧 » | « Tu en es à 3 verres sur 8. » |
| Nouvelle lune | « Nouvelle lune ce soir 🌑 » | « Un beau moment pour semer une envie. » |
| Pleine lune | « Pleine lune ce soir 🌕 » | « Un beau moment pour lâcher prise. » |
| Test | « Bloom est bien connectée ✨ » | « Tes rappels arriveront ici. » |
| Rappel lié (routine) | nom de la routine | « Ta routine t'attend. » |
| Rappel lié (habitude) | nom de l'habitude | « Un petit pas pour aujourd'hui. » |
| Rappel lié (tâche) | titre de la tâche | « C'est le moment d'y penser. » |
| Rappel libre | titre choisi (≤ 30) | « Un petit mot de toi, pour toi. » |

### Onboarding

| Écran | Titre | Texte |
|---|---|---|
| Installation (Safari iPhone) | « Bienvenue dans ton univers » | « Installe Bloom sur ton iPhone pour retrouver tes rituels en un geste, même hors ligne. » Étapes : Safari 26 « Touche « ⋯ » puis Partager », sinon « Touche le bouton Partager » ; « Choisis « Sur l'écran d'accueil » » ; « Ouvre Bloom depuis ton écran d'accueil ». Bouton « Passer ». |
| Rappels doux (app installée) | « Veux-tu que Bloom te rappelle tes rituels ? » | « Reçois des murmures discrets au bon moment de la journée, sans jamais te sentir pressée. Tu pourras les ajuster à tout moment. » Bouton « Activer mes rappels », lien « Plus tard ». |
| Rappels activés | « C'est prêt » | « Tes rappels arriveront sur cet iPhone, même quand Bloom est fermée. » Boutons « Envoyer un essai », « Continuer ». |
| Refus | « Pas de souci » | « Bloom ne t'enverra rien. Si tu changes d'avis, ouvre Réglages › Notifications › Bloom et autorise les notifications. » |
| Carte d'Aujourd'hui | « Active tes rappels doux » / « Tes rappels sont en pause » | « Bloom peut te murmurer tes routines et tes gorgées d'eau au bon moment. » / chemin des Réglages. Bouton « Choisir mes rappels ». |

### Profil et réglages

| Élément | Texte |
|---|---|
| Mon voyage | « N jours avec Bloom », « N jours de série », « N petits gestes » (singulier sous 2). |
| Membre depuis | « Membre depuis décembre 2026 » (mois de création, fuseau de l'utilisatrice). |
| Mot de passe | Feuille « Changer de mot de passe », « Tes autres appareils seront déconnectés. » Réussite : « Ton nouveau mot de passe est actif. Tes autres appareils devront se reconnecter. » Erreur : « Ce mot de passe n'est pas le bon. » |
| Adresse | Feuille « Changer d'adresse », « Un lien de confirmation partira à ton adresse actuelle et à la nouvelle. » Réussite : « Deux liens sont partis… Ouvre les deux pour terminer le changement. » Page du lien : « Plus qu'une étape » puis « C'est fait ». E-mails : « Confirme ta nouvelle adresse Bloom », « Ton adresse Bloom a changé ». |
| Fuseau | « Il décide quand commence ta journée et à quelle heure partent tes rappels. » Bouton « Utiliser celui de cet appareil : Ville ». |
| Rappels de l'appareil | « Activés sur cet appareil » · « Pas encore activés ici » · « En pause sur cet appareil » (chemin des Réglages) · « Installe Bloom d'abord » · « Pas de notifications ici ». Bouton « Envoyer un essai ». |
| Export | Ligne « Exporter mes données » (« Un fichier avec tout ton contenu »). Boutons « Préparer mon fichier » puis « Enregistrer le fichier ». Erreurs : « Le fichier n'a pas pu être préparé. Réessaie dans un instant. », « Tu as déjà préparé plusieurs fichiers. Réessaie dans un quart d'heure. » |
| Suppression | Lien « Supprimer mon compte ». Feuille « Supprimer ton compte ? » : « Tout ce que tu as confié à Bloom sera effacé pour toujours… Il n'y aura pas de retour possible. » Encadré « Avant de partir, garde une copie ». Champ « Écris SUPPRIMER pour confirmer ». Boutons « Supprimer définitivement », « Garder mon compte ». |
| Au revoir | « Ton espace est refermé » : « Tout ce que tu avais confié à Bloom a été effacé. Merci d'avoir fait un bout de chemin ensemble. » Bouton « Revenir à l'accueil ». |

## 5. Modèles par défaut (créés à l'onboarding)

**Routines**
- **Matin** : Verre d'eau · Étirements (5 min) · Nettoyant visage · Sérum · Crème + SPF · Intention du jour
- **Soir** : Démaquillage · Nettoyant · Sérum · Crème de nuit · Lecture (15 min) · Gratitude
- **Sport** : Échauffement (10 min) · Séance · Étirements (10 min) · Protéines / collation · Note de ressenti
- **Skincare** : Double nettoyage · Gommage (hebdo) · Masque · Sérum · Hydratant
- **Sunday Reset** : Bilan de la semaine · Changer les draps · Ménage express · Préparer les repas · Planifier la semaine · Intentions

**Habitudes**
- Hydratation : 8 verres · Lecture : 10 min · Méditation : 1 · Sport : 1 (lun., mer., ven.)

Ce sont des propositions modifiables et supprimables.

## 6. Grimoire

### 6.1 Principes

1. **Tradition ≠ science.** Les propriétés des pierres, plantes et astres sont présentées comme **« traditionnellement attribuées »**, **« dans la tradition »**, **« symbolise »**. Jamais « guérit », « soigne », « traite » ou « prouvé ».
2. **Sécurité d'abord.** Toute fiche qui touche le corps (plantes, huiles essentielles, encens, bougies, bains rituels) a des **précautions obligatoires**.
3. **Respect des cultures.** Les pratiques venant d'une culture précise sont présentées avec leur origine, sans appropriation caricaturale.
4. **Créations originales.** Les textes sont écrits pour Bloom. Pas de copie de livres ou de sites, pas de citation longue.
5. **Contenu présenté comme une inspiration, pas une prescription.** Le ton reste léger et ouvert.

### 6.2 Structure d'une fiche (MDX)

```mdx
export const fiche = {
  title: "Améthyste",
  subtitle: "Quartz violet", // ce que c'est, sans poésie
  summary: "La pierre du calme, associée au soir et à l'intuition.",
  tags: ["violette", "sommeil"], // mots qu'on pourrait chercher
  correspondences: { Couleur: "violet", Élément: "air" },
  illustration: "amethyste", // facultatif : sinon, le symbole du chapitre
  precautions: { risks: ["pierre"], notes: ["Ce qui est propre à cette fiche."] },
};

<Tradition>
Ce qu'on raconte, d'où ça vient, ce que ça symbolise.
</Tradition>

## Usages symboliques
…

## Entretien
…

<Science>
Ce qu'on sait, et ce qu'aucune étude ne montre.
</Science>
```

- Chapitres (dossiers) : `rituels`, `pierres-cristaux`, `plantes`, `magie-folklore`, `nature-saisons`, `astrologie`, `tarot`.
- **Rituels** : « Le rituel » en étapes numérotées, puis une variante (`## Sans flamme`, `## À deux`). Les correspondances donnent le moment, la durée et ce qu'il faut préparer. Rien à acheter, rien à brûler hors d'une bougie (D61).
- **Rituel jouable** : ses étapes s'écrivent dans `fiche.ritual`, et `<Etapes steps={fiche.ritual.steps} />` les affiche sous « Le rituel ». Une phrase ou deux par étape, 140 caractères au plus. Réservé aux rituels sans précaution : le lecteur n'en montre pas (D65).
- **Saisons** : « Dans la nature » (ce qu'on peut observer en France), puis « Pour la fêter », trois idées simples. Les dates sont celles de l'hémisphère Nord (D62).
- **Récits** : « Sur ses traces » (lieux et objets réels), puis « Une page à écrire », une question pour le journal. Légendes anciennes uniquement, jamais un personnage de film ou de roman récent (D63).
- Un fait historique ou scientifique se vérifie avant d'être écrit. Une symbolique récente est dite récente.

### 6.3 Bloc de précautions (plantes et huiles essentielles)

`risks` choisit les textes communs, écrits une fois dans `features/grimoire/precautions.ts` : `pierre`, `plante`, `huile`, `feu`, `bain`. Ils s'affichent sous « En toute sécurité ». Le champ est obligatoire, même vide, et le build refuse une fiche qui parle de bougie, d'encens, de tisane, de bain ou d'huile essentielle sans le risque qui va avec.

Les textes couvrent au minimum :
- Ne remplace pas un avis médical. En cas de traitement, de maladie ou de doute, demander à un médecin ou à un pharmacien.
- Déconseillé pendant la grossesse et l'allaitement, et chez l'enfant, sauf avis médical.
- Huiles essentielles : **jamais pures sur la peau ni par voie orale**, test d'allergie au pli du coude, éloigner des yeux, garder hors de portée des enfants et des animaux (certaines sont toxiques pour les chats et les chiens).
- Plantes : bien identifier la plante (risque de confusion avec des espèces toxiques), ne pas consommer une plante cueillie sans certitude.
- Bougies et encens : ne jamais laisser sans surveillance, aérer la pièce.
- Pierres : jamais dans une eau qu'on boit, loin des jeunes enfants et des animaux, jamais de collier à un bébé.

Le texte de ce bloc est relu à chaque nouvelle fiche concernée.

**Plantes** (D60) :
- Chaque fiche a au moins une précaution qui lui est propre dans `notes` ; le build la refuse sinon. Elle vient de la monographie de l'Agence européenne des médicaments (EMA, HMPC), sections 4.3 à 4.8. Pour les animaux, la source est l'ASPCA.
- Jamais de dosage ni de recette de remède. « Côté science » dit ce que l'EMA reconnaît, et sur quelle base (usage ancien ou essais cliniques).
- L'`Astre` des correspondances suit l'herbier de Nicholas Culpeper (1653).

### 6.4 Astrologie et tarot

- Les descriptions des signes et des cartes sont **introspectives et positives**, jamais fatalistes ni alarmantes (« Une invitation à… » plutôt que « Attention, malheur »).
- Le tarot utilise les **noms traditionnels** des arcanes (« La Lune », « L'Étoile », « Le Bateleur »), avec des **illustrations originales** dans le style Bloom.
- Le tarot du jour est présenté comme un **outil de réflexion**, pas comme une prédiction.
- **Un signe** (D70) : ses dates en sous-titre, suivies de « environ », puis trois repères (élément, astre, saison). Le texte suit toujours le même ordre : `<Tradition>`, « Une invitation », « Une question pour toi » avec `<Question text="…" />`, puis `<Ciel>`, qui remplace `<Science>` : ce qu'on voit vraiment dans le ciel, et le rappel commun. Écrire « on lui prête », jamais « tu es ».
- **Une carte du tarot** (D67) : `fiche.card` donne son numéro, trois mots-clés qu'aucune autre carte ne porte, et une question. Le texte suit toujours le même ordre : `<Tradition>` (ce que montre la carte de Marseille), « Une invitation », « Une question pour toi » avec `<Question text={fiche.card.question} />`, puis `<Histoire>`, qui remplace `<Science>` et ajoute seule le rappel commun.
- **Tirage du jour** (D68) : « Une carte t'attend », puis « Touche la carte pour la révéler » et « Ta carte du jour ». On ne dit jamais que la carte annonce quelque chose : elle pose une question.
- Le build refuse « malheur », « danger », « présage », « destin » ou « prédire » hors de `<Histoire>`.
