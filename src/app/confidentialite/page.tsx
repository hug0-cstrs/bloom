import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { AuthScreen, BackButton } from "@/features/auth/screen";
import { PrivacyBack } from "./privacy-back";

export const metadata: Metadata = { title: "Politique de confidentialité" };

/** Adresse de contact du responsable, choisie par lui pour cette page (M7.2). */
const CONTACT = "hugo.casteras31@gmail.com";

/** Tout changement de fond impose de changer `PRIVACY_VERSION` (features/auth/schemas.ts). */
export default function PrivacyPage() {
  return (
    <AuthScreen
      back={
        <Suspense fallback={<BackButton href="/inscription" />}>
          <PrivacyBack />
        </Suspense>
      }
      headerClassName="pt-safe-20"
      header={
        <>
          <h1 className="type-title">Politique de confidentialité</h1>
          <p className="mt-1 text-sm text-muted-foreground">Version 15 du 31 décembre 2026</p>
        </>
      }
    >
      <BloomCard className="space-y-7 p-6">
        <Section title="En bref">
          <p>
            Ce que tu écris dans Bloom t&apos;appartient. Rien n&apos;est vendu, rien ne sert à la
            publicité, et aucun outil ne suit ton activité.
          </p>
        </Section>
        <Section title="Qui s'en occupe">
          <p>
            Bloom est un projet personnel et non commercial, accessible sur invitation. Le
            responsable est Hugo.C. Pour toute question sur tes données, écris à{" "}
            <a className="underline underline-offset-4" href={`mailto:${CONTACT}`}>
              {CONTACT}
            </a>
            .
          </p>
        </Section>
        <Section title="Ce que Bloom enregistre">
          <ul className="list-disc space-y-2 pl-5">
            <li>ton compte : prénom, adresse e-mail, mot de passe sous forme illisible ;</li>
            <li>tes réglages, dont le thème et le fuseau horaire ;</li>
            <li>
              ta date de naissance, si tu la donnes. Elle sert seulement à trouver ton signe dans le
              grimoire, et tu peux l&apos;effacer dans ton profil ;
            </li>
            <li>
              ta ville, si tu en choisis une pour la météo, avec une position arrondie à une dizaine
              de kilomètres. Bloom ne lit jamais la position de ton appareil ;
            </li>
            <li>
              ce que tu ajoutes : tâches, habitudes, routines, univers, citations, rappels, et pour
              la maison recettes, repas, courses et ménage ;
            </li>
            <li>
              les fiches du grimoire que tu marques, les notes que tu y écris et ta carte de tarot
              de chaque jour. Le verrou de ton journal ne les cache pas ;
            </li>
            <li>
              ce que tu choisis de noter sur toi : humeur, sommeil, séances de sport, journal. Ces
              informations sont sensibles, et rien ne t&apos;oblige à les remplir ;
            </li>
            <li>
              les photos que tu poses dans ton journal et les images que tu gardes dans Inspiration.
              Elles sont réduites sur ton appareil avant l&apos;envoi, et la position ou le modèle
              de téléphone qu&apos;elles contiennent sont retirés ;
            </li>
            <li>
              si tu actives les notifications, l&apos;adresse d&apos;envoi de chaque appareil et le
              nom de son navigateur, pour savoir où livrer tes rappels.
            </li>
          </ul>
          <p>
            Les chiffres de « Mon voyage », sur ton profil, sont calculés à partir de ces données à
            chaque visite. Ils ne sont pas enregistrés à part. Les jours éclos de ton jardin, eux,
            sont gardés, pour qu&apos;une fleur ne fane jamais.
          </p>
        </Section>
        <Section title="Pourquoi">
          <p>
            Uniquement pour faire fonctionner ton espace et t&apos;envoyer les rappels que tu as
            demandés. Tu donnes ton accord en créant ton compte, et tu peux le retirer à tout
            moment.
          </p>
        </Section>
        <Section title="Qui peut y accéder">
          <p>
            Les autres personnes inscrites ne voient jamais tes données. La personne qui administre
            Bloom a un accès technique à la base et aux photos, réservé à la maintenance et à la
            sécurité.
          </p>
          <p>
            Des prestataires techniques interviennent aussi : Supabase pour la base de données, les
            photos et les comptes, et Vercel pour le site, tous deux avec des serveurs à Paris ;
            Resend pour l&apos;envoi des e-mails, depuis l&apos;Irlande ; GitHub pour garder les
            sauvegardes, chiffrées et donc illisibles pour lui ; Apple, Google, Mozilla ou Microsoft
            pour acheminer les notifications. Vercel, Resend et GitHub sont des sociétés
            américaines, tenues aux garanties que le RGPD exige pour les transferts hors
            d&apos;Europe.
          </p>
          <p>
            Si tu utilises la météo, le serveur de Bloom interroge Open-Meteo. Ce service reçoit le
            nom de ville que tu cherches et la position arrondie, jamais ton identité ni ton adresse
            IP. Effacer ta ville suffit à arrêter la météo.
          </p>
        </Section>
        <Section title="Ta sécurité">
          <p>
            Pour protéger ton compte, Supabase garde un journal technique des connexions, avec leur
            date et l&apos;adresse IP utilisée, pendant une durée limitée. Bloom compte aussi les
            essais de connexion pendant un quart d&apos;heure, pour freiner les tentatives répétées,
            sous une forme illisible qui ne contient ni ton adresse ni ton IP.
          </p>
          <p>
            Changer de mot de passe ou d&apos;adresse, ou supprimer ton compte, demande ton mot de
            passe actuel. Un nouveau mot de passe déconnecte tes autres appareils, et une nouvelle
            adresse doit être confirmée depuis l&apos;ancienne et depuis la nouvelle.
          </p>
          <p>
            Tu peux verrouiller ton journal : il demande alors ton mot de passe, et se referme après
            quelques minutes hors de Bloom. Ce verrou le protège de quelqu&apos;un qui aurait ton
            appareil en main. Ce n&apos;est pas un chiffrement : l&apos;accès technique décrit plus
            haut reste possible.
          </p>
          <p>
            Face ID ou ton empreinte peuvent aussi l&apos;ouvrir, si tu l&apos;ajoutes. La
            reconnaissance se fait sur ton appareil : Bloom ne reçoit ni ton visage, ni ton
            empreinte. Il garde une clé publique, qui ne sert qu&apos;à vérifier que c&apos;est bien
            ton appareil, son type et la date d&apos;ajout. Tu peux le retirer dans ton profil.
            Changer de mot de passe le retire aussi.
          </p>
        </Section>
        <Section title="Combien de temps">
          <p>
            Tes données restent tant que ton compte existe. Quand tu le supprimes, elles sont
            effacées avec lui, tout de suite et sans retour possible. Seul le journal des connexions
            de Supabase garde encore quelque temps les dates et adresses IP déjà notées. Un appareil
            qui ne reçoit plus les notifications depuis longtemps est retiré de lui-même.
          </p>
          <p>
            Une photo ou une image que tu retires disparaît tout de suite de Bloom. Son fichier est
            effacé un jour ou deux plus tard, pour que tu puisses annuler.
          </p>
          <p>
            Pour ne rien perdre en cas de panne, une copie chiffrée de la base et de tes photos est
            faite chaque nuit et gardée 30 jours. Une photo retirée ou un compte supprimé disparaît
            donc aussi des sauvegardes en 30 jours environ.
          </p>
        </Section>
        <Section title="Les cookies">
          <p>
            Bloom n&apos;utilise que des cookies indispensables, pour te garder connectée, terminer
            ton inscription, afficher ton thème à la bonne heure, savoir que ton journal est ouvert
            et que cet appareil peut l&apos;ouvrir. Ton appareil garde aussi quelques repères, comme
            le fait d&apos;avoir déjà vu le guide d&apos;installation. Ils sont effacés quand tu te
            déconnectes.
          </p>
          <p>
            Quand tu écris dans ton journal ou une note du grimoire, le texte pas encore enregistré
            reste sur ton appareil, pour ne rien perdre sans connexion. Il en est effacé dès
            qu&apos;il est enregistré, ou quand tu te déconnectes.
          </p>
          <p>
            Pour s&apos;ouvrir sans connexion, Bloom garde aussi sur ton appareil une copie
            d&apos;Aujourd&apos;hui et de ta liste de courses. Elle ne contient aucune page de ton
            journal. Elle n&apos;est pas chiffrée : comme Bloom ouvert, elle peut être lue par
            quelqu&apos;un qui aurait ton appareil déverrouillé en main. Elle est effacée quand tu
            te déconnectes.
          </p>
          <p>
            Ce que tu notes ou coches d&apos;un geste (humeur, eau, habitudes, sommeil, énergie,
            tâches, courses) attend aussi sur ton appareil, non chiffré, jusqu&apos;à son
            enregistrement. Sans connexion, il y reste 30 jours au plus. Il est effacé dès
            qu&apos;il est enregistré, ou quand tu te déconnectes.
          </p>
        </Section>
        <Section title="Tes droits">
          <p>
            Depuis ton profil, tu peux à tout moment corriger ton prénom, ton adresse e-mail et tes
            réglages, récupérer toutes tes données et tes photos dans un fichier (« Exporter mes
            données »), et supprimer ton compte avec tout ce qu&apos;il contient (« Supprimer mon
            compte »). Pour toute autre demande, ou pour t&apos;opposer à l&apos;utilisation de tes
            données, écris à {CONTACT}. Si la réponse ne te convient pas, tu peux saisir la CNIL sur
            cnil.fr.
          </p>
        </Section>
      </BloomCard>
    </AuthScreen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="type-section">{title}</h2>
      {children}
    </section>
  );
}
