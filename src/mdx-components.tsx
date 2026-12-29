import { Children, type ReactNode } from "react";
import type { MDXComponents } from "mdx/types";
import { fr } from "@/lib/typography";

const SECTION = "not-first:mt-6 not-first:border-t not-first:border-border/60 not-first:pt-6";
const PROSE = "mt-2 text-muted-foreground text-pretty";
const LIST = `${PROSE} list-decimal space-y-1 pl-5`;

/** Espaces insécables et apostrophes : les fiches s'écrivent avec un clavier ordinaire. */
const typeset = (children: ReactNode) =>
  Children.map(children, (child) => (typeof child === "string" ? fr(child) : child));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={SECTION}>
      <h2 className="type-section">{title}</h2>
      {children}
    </section>
  );
}

/** Composants des fiches du grimoire (`content/grimoire`), sans import dans chaque fichier. */
const components = {
  h2: ({ children }) => <h2 className={`${SECTION} type-section`}>{typeset(children)}</h2>,
  p: ({ children }) => <p className={PROSE}>{typeset(children)}</p>,
  ul: ({ children }) => <ul className={`${PROSE} list-disc space-y-1 pl-5`}>{children}</ul>,
  ol: ({ children }) => <ol className={LIST}>{children}</ol>,
  li: ({ children }) => <li>{typeset(children)}</li>,
  /** Étapes d'un rituel jouable, écrites dans `fiche.ritual`. */
  Etapes: ({ steps }: { steps: string[] }) => (
    <ol className={LIST}>
      {steps.map((step) => (
        <li key={step}>{fr(step)}</li>
      ))}
    </ol>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{typeset(children)}</strong>
  ),
  Tradition: ({ children }: { children: ReactNode }) => (
    <Section title="Dans la tradition">{children}</Section>
  ),
  Science: ({ children }: { children: ReactNode }) => (
    <Section title="Côté science">{children}</Section>
  ),
} satisfies MDXComponents;

export const useMDXComponents = (): MDXComponents => components;
