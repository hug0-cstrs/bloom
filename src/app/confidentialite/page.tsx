import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { AuthScreen } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Politique de confidentialité" };

/** Tout changement de fond impose de changer `PRIVACY_VERSION` (features/auth/schemas.ts). */
export default function PrivacyPage() {
  return (
    <AuthScreen
      backHref="/inscription"
      headerClassName="pt-safe-20"
      header={
        <>
          <h1 className="type-title">Politique de confidentialité</h1>
          <p className="mt-1 text-sm text-muted-foreground">Version 2 du 20 décembre 2026</p>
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
            Bloom est un projet personnel, accessible sur invitation. Pour toute question sur tes
            données, écris à la personne qui t&apos;a envoyé ton code d&apos;invitation.
          </p>
        </Section>
        <Section title="Ce que Bloom enregistre">
          <ul className="list-disc space-y-2 pl-5">
            <li>ton compte : prénom, adresse e-mail, mot de passe sous forme illisible ;</li>
            <li>
              tes réglages, dont le thème, le fuseau horaire et ta date de naissance si tu la donnes
              ;
            </li>
            <li>
              ta ville, si tu en choisis une pour la météo, avec une position arrondie à une dizaine
              de kilomètres. Bloom ne lit jamais la position de ton appareil ;
            </li>
            <li>ce que tu ajoutes : tâches, habitudes, routines et rappels ;</li>
            <li>
              ce que tu choisis de noter sur toi : humeur, sommeil, journal. Ces informations sont
              sensibles, et rien ne t&apos;oblige à les remplir ;
            </li>
            <li>l&apos;identifiant de tes appareils, si tu actives les notifications.</li>
          </ul>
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
            Bloom a un accès technique à la base, réservé à la maintenance et à la sécurité.
          </p>
          <p>
            Des prestataires techniques interviennent aussi : Supabase pour la base de données et
            les comptes, l&apos;hébergeur du site, le service d&apos;envoi des e-mails, et Apple,
            Google, Mozilla ou Microsoft pour acheminer les notifications.
          </p>
          <p>
            Si tu utilises la météo, le serveur de Bloom interroge Open-Meteo. Ce service reçoit le
            nom de ville que tu cherches et la position arrondie, jamais ton identité ni ton adresse
            IP. Effacer ta ville suffit à arrêter la météo.
          </p>
        </Section>
        <Section title="Combien de temps">
          <p>
            Tes données restent tant que ton compte existe. Quand il est supprimé, elles sont
            effacées avec lui.
          </p>
        </Section>
        <Section title="Les cookies">
          <p>
            Bloom n&apos;utilise que des cookies indispensables, pour te garder connectée et
            terminer ton inscription. Ton thème est gardé sur ton appareil.
          </p>
        </Section>
        <Section title="Tes droits">
          <p>
            Tu peux demander à consulter, corriger, récupérer ou supprimer tes données, et
            t&apos;opposer à leur utilisation. Si la réponse ne te convient pas, tu peux saisir la
            CNIL sur cnil.fr.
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
