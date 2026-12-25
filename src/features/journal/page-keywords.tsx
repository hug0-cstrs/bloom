"use client";

import { PlusIcon, TagIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KEYWORD_COLORS } from "./keyword-buttons";
import { addKeywords, MAX_KEYWORD, MAX_KEYWORDS, suggestKeywords } from "./keywords";

/** Mots-clés de la page. Ils s'enregistrent avec le texte. */
export function PageKeywords({
  keywords,
  known,
  onChange,
  disabled,
}: {
  keywords: string[];
  /** Déjà utilisés dans le journal, du plus au moins fréquent. */
  known: string[];
  onChange: (keywords: string[]) => void;
  disabled: boolean;
}) {
  const section = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const suggestions = open ? suggestKeywords(keywords, typed, known) : [];

  // Les suggestions poussent le champ vers le bas : il reste à l'écran.
  useEffect(() => {
    if (open) field.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  function add(words: string) {
    setTyped("");
    const next = addKeywords(keywords, words, known);
    if (next.length > keywords.length) onChange(next);
    // Le champ disparaît avec le dernier mot-clé : le focus reste dans la section.
    if (next.length === MAX_KEYWORDS) section.current?.focus();
  }

  function remove(keyword: string) {
    onChange(keywords.filter((other) => other !== keyword));
    section.current?.focus();
  }

  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-label="Mots-clés de la page"
      className="mt-6 space-y-3 outline-none"
      onBlur={({ currentTarget, relatedTarget }) => {
        if (currentTarget.contains(relatedTarget)) return;
        // Toucher ailleurs garde le mot en cours.
        if (typed) add(typed);
        setOpen(false);
      }}
    >
      {keywords.length > 0 && (
        <ul className="flex flex-wrap gap-2.5">
          {keywords.map((keyword) => (
            <li
              key={keyword}
              className={cn(
                KEYWORD_COLORS,
                "flex h-9 max-w-full items-center rounded-full pl-4 text-sm font-semibold",
              )}
            >
              <span className="truncate">{keyword}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Retirer le mot-clé ${keyword}`}
                disabled={disabled}
                className="hover:bg-orchid-foreground/10 hover:text-orchid-foreground dark:hover:bg-orchid-foreground/10"
                onClick={() => remove(keyword)}
              >
                <XIcon className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {/* Au-dessus du champ : en dessous, le clavier du téléphone les cacherait. La ligne garde
          sa hauteur pendant la frappe, pour que le champ ne saute pas. */}
      {open && suggestKeywords(keywords, "", known).length > 0 && (
        <div className="min-h-12">
          {suggestions.length > 0 && (
            <ul
              aria-label="Mots-clés déjà utilisés"
              className="-mx-5 flex scroll-px-5 scrollbar-none gap-2.5 overflow-x-auto px-5 py-1.5"
            >
              {suggestions.map((keyword) => (
                <li key={keyword} className="shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    // En contour : proposé, pas encore sur la page.
                    className="border-orchid bg-card text-card-foreground"
                    // Le clavier reste ouvert, et le champ ne valide pas le mot à moitié tapé.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      field.current?.focus();
                      add(keyword);
                    }}
                  >
                    <PlusIcon aria-hidden="true" />
                    {keyword}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {keywords.length < MAX_KEYWORDS && (
        <div className="relative max-w-72">
          <TagIcon
            aria-hidden="true"
            strokeWidth={1.75}
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
          />
          <Input
            ref={field}
            aria-label="Ajouter un mot-clé"
            placeholder="Ajouter un mot-clé"
            autoComplete="off"
            autoCapitalize="none"
            enterKeyHint="done"
            maxLength={MAX_KEYWORD}
            value={typed}
            disabled={disabled}
            onFocus={() => setOpen(true)}
            onChange={({ target: { value } }) =>
              value.includes(",") ? add(value) : setTyped(value)
            }
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              add(typed);
            }}
            className="h-11 scroll-mb-6 rounded-full pl-11"
          />
        </div>
      )}
    </section>
  );
}
