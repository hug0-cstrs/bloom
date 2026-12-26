"use client";

import { EllipsisIcon, QuoteIcon } from "lucide-react";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { BloomCard } from "@/components/bloom/card";
import { CHIP, pickOne } from "@/components/bloom/choice";
import type { Choice } from "@/components/bloom/choice-list";
import { ImagePicker } from "@/components/bloom/image-picker";
import { ImageViewer } from "@/components/bloom/image-viewer";
import { EmptyState } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { onlySome } from "@/lib/images/limits";
import { useUploads } from "@/lib/images/use-uploads";
import { succeeds } from "@/lib/notify";
import { useRemoval } from "@/lib/use-removal";
import { deleteInspiration, restoreInspiration, setInspirationFavorite } from "./actions";
import {
  IMAGES_URL,
  imageUrl,
  MAX_INSPIRATIONS,
  placesNote,
  quoteRatio,
  tileRatio,
  type Inspiration,
} from "./images";
import { InspirationGrid, More, type Tile } from "./inspiration-grid";
import { InspirationSheet, type SheetTools } from "./inspiration-sheet";
import { NewQuote } from "./quote-form";

/** Inspirations montrées d'abord, puis à chaque fois que la fin de la grille approche. */
const BATCH = 24;

const TABS = {
  moodboards: { label: "Moodboards", has: () => true },
  citations: { label: "Citations", has: ({ kind }: Inspiration) => kind === "quote" },
  favoris: { label: "Favoris", has: ({ favorite }: Inspiration) => favorite },
};
type Tab = keyof typeof TABS;
const TAB_NAMES = Object.keys(TABS) as Tab[];

/** Filtre par univers : aucun. */
const ALL = "tout";

export function InspirationBoard({
  inspirations,
  universes,
}: {
  inspirations: Inspiration[];
  universes: Choice[];
}) {
  const { uploads, add, retry, forget } = useUploads({ endpoint: IMAGES_URL, noun: "image" });
  const { removed, pending, remove, undo } = useRemoval<Inspiration>({
    onRemove: ({ id }) => deleteInspiration({ id }),
    onRestore: restoreInspiration,
  });
  const [items, showFavorite] = useOptimistic(
    inspirations,
    (all, { id, favorite }: { id: string; favorite: boolean }) =>
      all.map((item) => (item.id === id ? { ...item, favorite } : item)),
  );
  const [tab, setTab] = useState<Tab>("moodboards");
  const [filter, setFilter] = useState(ALL);
  const [shown, setShown] = useState(BATCH);
  /** Les images de la vue au moment de l'ouverture : la suite ne change pas pendant qu'on glisse. */
  const [viewed, setViewed] = useState<{ start: number; ids: string[] } | null>(null);
  const [held, setHeld] = useState<{ item: Inspiration; open: boolean } | null>(null);
  const [writing, setWriting] = useState(false);

  const saved = new Set(inspirations.map(({ id }) => id));
  const waiting = uploads.filter(({ id }) => !saved.has(id));
  const sending = waiting.filter(({ status }) => status !== "failed").length;
  const places = MAX_INSPIRATIONS - inspirations.length - waiting.length;
  const note = placesNote(places);
  const empty = inspirations.length + waiting.length === 0;

  const inTab = items.filter(TABS[tab].has);
  // Seulement les univers qui ont quelque chose à montrer ici : aucun filtre ne mène à du vide.
  const filled = universes.filter(({ id }) => inTab.some((item) => item.universes.includes(id)));
  const universe = filled.some(({ id }) => id === filter) ? filter : ALL;
  const chosen =
    universe === ALL ? inTab : inTab.filter((item) => item.universes.includes(universe));

  const previews = new Map(uploads.map(({ id, preview }) => [id, preview]));
  const tiles: Tile[] = [
    // La dernière choisie en premier, comme une fois enregistrées : rien ne change de place.
    ...(tab === "moodboards" && universe === ALL ? waiting.toReversed() : []).map(
      ({ id, preview, ratio, status }) => ({
        kind: "image" as const,
        id,
        src: preview,
        ratio: tileRatio(ratio),
        status: status === "failed" ? ("failed" as const) : ("sending" as const),
        favorite: false,
      }),
    ),
    ...chosen.map((item) =>
      item.kind === "quote"
        ? { kind: item.kind, id: item.id, ratio: quoteRatio(item), item }
        : {
            kind: item.kind,
            id: item.id,
            src: previews.get(item.id) ?? imageUrl(item.id, "vignette"),
            ratio: tileRatio(item.width / item.height),
            status: "saved" as const,
            favorite: item.favorite,
          },
    ),
  ];

  /** Revient à la vue où la nouvelle inspiration va apparaître. */
  function showAll(next: Tab) {
    setTab(next);
    setFilter(ALL);
    setShown(BATCH);
  }

  function pick(files: File[]) {
    if (files.length > places) toast.error(onlySome(places, "image"));
    showAll("moodboards");
    void add(files.slice(0, places));
  }

  function hold({ id }: Tile) {
    const item = items.find((candidate) => candidate.id === id);
    if (item) setHeld({ item, open: true });
  }

  function open(tile: Tile) {
    if (tile.kind === "quote") return hold(tile);
    const ids = chosen.flatMap(({ kind, id }) => (kind === "image" ? [id] : []));
    setViewed({ start: ids.indexOf(tile.id), ids });
  }

  const tools: SheetTools = {
    universes,
    onFavorite: ({ id, favorite }) =>
      startTransition(async () => {
        showFavorite({ id, favorite: !favorite });
        if (await succeeds(setInspirationFavorite({ id, favorite: !favorite }))) {
          toast.success(favorite ? "Retirée de tes favoris." : "Ajoutée à tes favoris.");
        }
      }),
    onRemove(item) {
      setViewed(null);
      remove(item, () => forget(item.id));
    },
  };

  const images = (viewed?.ids ?? []).flatMap((id) => {
    const item = items.find((candidate) => candidate.id === id);
    return item?.kind === "image" ? [item] : [];
  });
  const gone = removed?.kind === "quote" ? "Citation supprimée." : "Image supprimée.";

  const picker = <ImagePicker noun="image" label="Ajouter des images" onPick={pick} />;
  const write = (label: "always" | "wide") => (
    <Button
      variant="outline"
      aria-label="Écrire une citation"
      className={label === "always" ? "bg-card" : "bg-card max-lg:size-11 max-lg:px-0"}
      onClick={() => setWriting(true)}
    >
      <QuoteIcon strokeWidth={1.75} />
      <span className={label === "always" ? undefined : "max-lg:hidden"}>Écrire une citation</span>
    </Button>
  );

  return (
    <>
      {/* Reste en haut de l'écran : on supprime souvent au milieu d'une longue grille. */}
      <div className="sticky top-0 z-10 pt-safe-2 empty:hidden">
        {(sending > 0 || removed) && (
          <div className="mb-4 flex min-h-13 items-center justify-between gap-3 rounded-full border border-border/60 bg-card py-1 pr-2 pl-5 text-sm shadow-soft">
            <p aria-hidden="true">
              {sending > 0
                ? sending === 1
                  ? "Envoi de l'image…"
                  : `Envoi de ${sending} images…`
                : gone}
            </p>
            {removed && sending === 0 && (
              <Button variant="secondary" size="sm" disabled={pending} onClick={undo}>
                Annuler
              </Button>
            )}
          </div>
        )}
      </div>
      <p role="status" className="sr-only">
        {sending > 0 ? "Envoi en cours" : removed && gone}
      </p>

      {empty ? (
        <BloomCard>
          <EmptyState
            title="Tes images à rêver"
            description="Une lumière, une tenue, une phrase : garde ici ce qui te fait envie."
            illustration="inspiration-coiffeuse"
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                {picker}
                {write("always")}
              </div>
            }
          />
        </BloomCard>
      ) : (
        <Tabs
          value={tab}
          onValueChange={(value: Tab) => {
            setTab(value);
            setShown(BATCH);
          }}
          className="gap-4"
        >
          <TabsList className="w-full max-w-md">
            {TAB_NAMES.map((name) => (
              <TabsTrigger key={name} value={name} className="px-2">
                {TABS[name].label}
              </TabsTrigger>
            ))}
          </TabsList>

          {TAB_NAMES.map((name) => (
            <TabsContent key={name} value={name} className="space-y-4 text-base">
              {filled.length > 0 && (
                <ToggleGroup
                  aria-label="Filtrer par univers"
                  value={[universe]}
                  onValueChange={pickOne(universe, (id: string) => {
                    setFilter(id);
                    setShown(BATCH);
                  })}
                  className="-mx-5 w-auto scroll-px-5 scrollbar-none overflow-x-auto rounded-none px-5 py-1.5 lg:mx-0 lg:flex-wrap lg:px-0"
                >
                  {[{ id: ALL, name: "Tout" }, ...filled].map((choice) => (
                    <ToggleGroupItem key={choice.id} value={choice.id} className={CHIP}>
                      {choice.name}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              )}
              {note && (
                <p className="rounded-2xl border border-border/60 bg-card px-4 py-3 text-sm">
                  {note}
                </p>
              )}
              {places > 0 && name !== "favoris" && (
                <div className="flex flex-wrap items-center gap-3">
                  {name === "moodboards" && picker}
                  {write(name === "citations" ? "always" : "wide")}
                </div>
              )}

              {tiles.length > 0 ? (
                <section aria-label="Mes inspirations">
                  <InspirationGrid
                    tiles={tiles.slice(0, shown)}
                    onOpen={open}
                    onHold={hold}
                    onRetry={retry}
                    onAbandon={forget}
                  />
                  {tiles.length > shown && (
                    <More key={shown} onMore={() => setShown((count) => count + BATCH)} />
                  )}
                </section>
              ) : (
                <BloomCard>
                  {name === "citations" ? (
                    <EmptyState
                      title="Tes mots à garder"
                      description="Une phrase lue, entendue, ou de toi : elle aura sa place ici."
                    />
                  ) : (
                    <EmptyState
                      title="Pas encore de favori"
                      description="Garde le doigt sur une inspiration pour l'ajouter à tes favoris."
                    />
                  )}
                </BloomCard>
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}

      {viewed && images.length > 0 && (
        <ImageViewer
          images={images}
          start={viewed.start}
          noun="image"
          src={(id) => imageUrl(id, "photo")}
          alt={(number) => `Inspiration ${number}`}
          action={(id) => (
            <ViewerActions item={images.find((image) => image.id === id)!} {...tools} />
          )}
          onClose={() => setViewed(null)}
        />
      )}
      {held && (
        <InspirationSheet
          // L'état à jour tant qu'elle existe ; supprimée, la feuille se referme sans se vider.
          item={items.find(({ id }) => id === held.item.id) ?? held.item}
          open={held.open}
          onOpenChange={(open) => setHeld({ ...held, open })}
          {...tools}
        />
      )}
      <NewQuote
        open={writing}
        onOpenChange={setWriting}
        onAdded={() => showAll(tab === "citations" ? tab : "moodboards")}
      />
    </>
  );
}

/** Dans la fenêtre de l'image, pour que la feuille s'ouvre par-dessus sans la refermer. */
function ViewerActions({ item, ...tools }: SheetTools & { item: Inspiration }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Actions sur cette image"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <EllipsisIcon />
      </Button>
      <InspirationSheet item={item} open={open} onOpenChange={setOpen} {...tools} />
    </>
  );
}
