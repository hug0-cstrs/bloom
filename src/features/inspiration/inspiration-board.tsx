"use client";

import { QuoteIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BloomCard } from "@/components/bloom/card";
import { CHIP, pickOne } from "@/components/bloom/choice";
import type { Choice } from "@/components/bloom/choice-list";
import { ImagePicker } from "@/components/bloom/image-picker";
import { EmptyState } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { onlySome } from "@/lib/images/limits";
import { useUploads } from "@/lib/images/use-uploads";
import { IMAGES_URL, MAX_INSPIRATIONS, placesNote, tileRatio, type Inspiration } from "./images";
import { InspirationGrid, More, toTile, type Tile } from "./inspiration-grid";
import { NewQuote } from "./quote-form";
import { useWall } from "./use-wall";
import { WallLayers, WallNotice } from "./wall";

/** Inspirations montrées d'abord, puis à chaque fois que la fin de la grille approche. */
const BATCH = 24;

const TABS = {
  moodboards: { label: "Moodboards", has: () => true },
  citations: { label: "Citations", has: ({ kind }: Inspiration) => kind === "quote" },
  favoris: { label: "Favoris", has: ({ favorite }: Inspiration) => favorite },
};
type Tab = keyof typeof TABS;
const TAB_NAMES = Object.keys(TABS) as Tab[];

const NOTHING_YET: Record<Tab, { title: string; description: string }> = {
  moodboards: {
    title: "Cet univers attend ses images",
    description: "Ajoute ici ce qui lui ressemble.",
  },
  citations: {
    title: "Tes mots à garder",
    description: "Une phrase lue, entendue, ou de toi\u00a0: elle aura sa place ici.",
  },
  favoris: {
    title: "Pas encore de favori",
    description: "Garde le doigt sur une inspiration pour l'ajouter à tes favoris.",
  },
};

/** Filtre par univers : aucun. */
const ALL = "tout";

export function InspirationBoard({
  inspirations,
  universes,
  start,
}: {
  inspirations: Inspiration[];
  universes: Choice[];
  /** Univers à montrer d'abord, même s'il est encore vide. */
  start?: string;
}) {
  const { uploads, add, retry, forget } = useUploads({ endpoint: IMAGES_URL, noun: "image" });
  const wall = useWall(inspirations, forget);
  const { items } = wall;
  const [tab, setTab] = useState<Tab>("moodboards");
  const [filter, setFilter] = useState(start ?? ALL);
  const [shown, setShown] = useState(BATCH);
  const [writing, setWriting] = useState(false);

  const saved = new Set(inspirations.map(({ id }) => id));
  const waiting = uploads.filter(({ id }) => !saved.has(id));
  const sending = waiting.filter(({ status }) => status !== "failed").length;
  const places = MAX_INSPIRATIONS - inspirations.length - waiting.length;
  const note = placesNote(places);

  const inTab = items.filter(TABS[tab].has);
  // Seulement les univers qui ont quelque chose à montrer ici, et celui d'où l'on vient.
  const filled = universes.filter(
    ({ id }) => id === start || inTab.some((item) => item.universes.includes(id)),
  );
  /** L'univers affiché : ce qu'on ajoute y est rangé. */
  const world = filled.find(({ id }) => id === filter);
  const chosen = world ? inTab.filter((item) => item.universes.includes(world.id)) : inTab;
  const empty = !world && inspirations.length + waiting.length === 0;

  const previews = new Map(uploads.map(({ id, preview }) => [id, preview]));
  const arriving =
    tab === "moodboards"
      ? waiting.filter(({ fields }) => !world || fields.universe === world.id)
      : [];
  const tiles: Tile[] = [
    // La dernière choisie en premier, comme une fois enregistrées : rien ne change de place.
    ...arriving.toReversed().map(({ id, preview, ratio, status }) => ({
      kind: "image" as const,
      id,
      src: preview,
      ratio: tileRatio(ratio),
      status: status === "failed" ? ("failed" as const) : ("sending" as const),
      favorite: false,
    })),
    ...chosen.map((item) => toTile(item, previews.get(item.id))),
  ];

  /** Va à la vue où la nouvelle inspiration apparaît, dans le même univers. */
  function show(next: Tab) {
    setTab(next);
    setFilter(world?.id ?? ALL);
    setShown(BATCH);
  }

  function pick(files: File[]) {
    if (files.length > places) toast.error(onlySome(places, "image"));
    show("moodboards");
    void add(files.slice(0, places), world && { universe: world.id });
  }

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
      <WallNotice wall={wall} sending={sending} />

      {empty ? (
        <BloomCard>
          <EmptyState
            title="Tes images à rêver"
            description={
              "Une lumière, une tenue, une phrase\u00a0: garde ici ce qui te fait envie."
            }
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

          {/* Un seul panneau : avec un par onglet, l'ancien resterait un instant sous le nouveau. */}
          <TabsContent value={tab} className="space-y-4 text-base">
            {filled.length > 0 && (
              <ToggleGroup
                aria-label="Filtrer par univers"
                value={[world?.id ?? ALL]}
                onValueChange={pickOne(world?.id ?? ALL, (id: string) => {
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
            {places > 0 && tab !== "favoris" && (
              <div className="flex flex-wrap items-center gap-3">
                {tab === "moodboards" && picker}
                {write(tab === "citations" ? "always" : "wide")}
              </div>
            )}

            {world && places > 0 && tab !== "favoris" && (
              <p className="text-sm wrap-anywhere text-muted-foreground">
                Ce que tu ajoutes ici rejoint «&nbsp;{world.name}&nbsp;».
              </p>
            )}

            {tiles.length > 0 ? (
              <section aria-label="Mes inspirations">
                <InspirationGrid
                  tiles={tiles.slice(0, shown)}
                  onOpen={({ id }) => wall.open(id, chosen)}
                  onHold={({ id }) => wall.hold(id)}
                  onRetry={retry}
                  onAbandon={forget}
                />
                {tiles.length > shown && (
                  <More key={shown} onMore={() => setShown((count) => count + BATCH)} />
                )}
              </section>
            ) : (
              <BloomCard>
                <EmptyState {...NOTHING_YET[tab]} />
              </BloomCard>
            )}
          </TabsContent>
        </Tabs>
      )}

      <WallLayers wall={wall} universes={universes} />
      <NewQuote
        open={writing}
        onOpenChange={setWriting}
        universe={world?.id ?? null}
        onAdded={() => show(tab)}
      />
    </>
  );
}
