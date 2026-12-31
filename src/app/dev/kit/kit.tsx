"use client";

import { BookOpenIcon, ChevronRightIcon } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckCircle } from "@/components/bloom/check-circle";
import { Counter } from "@/components/bloom/counter";
import {
  CandleIcon,
  ClearingIcon,
  CloudyIcon,
  ConstellationIcon,
  CrystalIcon,
  MoonIcon,
  RainbowIcon,
  RainIcon,
  SparkleIcon,
  StormIcon,
  SunIcon,
} from "@/components/bloom/icons";
import { Illustration, type IllustrationName } from "@/components/bloom/illustration";
import { EmptyState, PageBackdrop, ScreenHeader, SectionHeader } from "@/components/bloom/layout";
import { CandleTimer } from "@/components/bloom/candle-timer";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { ProgressRing } from "@/components/bloom/progress-ring";
import { CardSkeleton, ChecklistSkeleton, SkeletonGroup } from "@/components/bloom/skeletons";
import { StarScale } from "@/components/bloom/star-scale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import illustrations from "@/lib/illustrations.json";
import { fadeUp, stagger } from "@/lib/motion";
import { showTheme, THEMES } from "@/lib/themes";

const ICONS = [
  ["Soleil", SunIcon],
  ["Éclaircie", ClearingIcon],
  ["Nuageux", CloudyIcon],
  ["Pluie", RainIcon],
  ["Orage", StormIcon],
  ["Arc-en-ciel", RainbowIcon],
  ["Lune", MoonIcon],
  ["Bougie", CandleIcon],
  ["Cristal", CrystalIcon],
  ["Constellation", ConstellationIcon],
  ["Étincelle", SparkleIcon],
] as const;

const MOONS = [
  ["Nouvelle lune", 0, true],
  ["Premier croissant", 0.2, true],
  ["Premier quartier", 0.5, true],
  ["Gibbeuse croissante", 0.78, true],
  ["Pleine lune", 1, true],
  ["Gibbeuse décroissante", 0.78, false],
  ["Dernier quartier", 0.5, false],
  ["Dernier croissant", 0.2, false],
] as const;

export function Kit() {
  const [tasks, setTasks] = useState([
    { title: "Préparer ma tisane et respirer 5 min", done: true },
    { title: "Terminer la présentation du studio", done: false },
    { title: "Écrire trois pages dans mon carnet", done: false },
  ]);
  const [water, setWater] = useState(5);
  const [energy, setEnergy] = useState<number | null>(4);
  const done = tasks.filter((t) => t.done).length;

  return (
    <>
      <PageBackdrop />
      <main className="mx-auto max-w-[480px] px-5 pb-safe-16 lg:max-w-5xl">
        <ScreenHeader
          illustration="theme"
          size="display"
          overline="Mardi 14 avril"
          title={
            <>
              Bonjour toi <SparkleIcon className="inline size-7 fill-gold stroke-gold" />
            </>
          }
          action={
            <div className="flex gap-1">
              {THEMES.map((t) => (
                <Button
                  key={t.id}
                  size="icon-sm"
                  variant="outline"
                  aria-label={t.label}
                  title={t.label}
                  onClick={() => showTheme(t.id)}
                >
                  <span className="size-4 rounded-full" style={{ background: t.themeColor }} />
                </Button>
              ))}
            </div>
          }
        />

        <motion.div
          variants={stagger()}
          initial="hidden"
          animate="show"
          className="grid gap-4 lg:grid-cols-2 lg:items-start"
        >
          <motion.div variants={fadeUp}>
            <BloomCard className="space-y-5">
              <SectionHeader title="Mes 3 priorités" detail={`${done}/3 accomplies`} />
              {tasks.map((task, i) => (
                <label key={task.title} className="flex cursor-pointer items-center gap-3">
                  <CheckCircle
                    checked={task.done}
                    onCheckedChange={(next) =>
                      setTasks(tasks.map((t, j) => (j === i ? { ...t, done: next } : t)))
                    }
                  />
                  <span className={task.done ? "text-muted-foreground line-through" : undefined}>
                    {task.title}
                  </span>
                </label>
              ))}
            </BloomCard>
          </motion.div>

          <motion.div variants={fadeUp}>
            <BloomCard className="flex items-center gap-4">
              <ProgressRing value={done} max={3} label="Routine du matin">
                {done}/3
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg/6 font-medium">Routine du matin</h3>
                <p className="text-sm text-muted-foreground">Sérum vitamine C</p>
              </div>
              <Button>Reprendre</Button>
            </BloomCard>
          </motion.div>

          <motion.div variants={fadeUp} className="grid grid-cols-2 gap-4">
            <BloomCard className="space-y-6 p-4">
              <p className="font-semibold">Hydratation</p>
              <Counter
                label="Hydratation"
                decreaseLabel="Retirer un verre"
                increaseLabel="Ajouter un verre"
                value={water}
                onValueChange={setWater}
                goal={8}
                className="gap-1"
              />
            </BloomCard>
            <BloomCard className="space-y-6 p-4">
              <p className="font-semibold">Énergie</p>
              <StarScale label="Énergie" value={energy} onValueChange={setEnergy} />
            </BloomCard>
          </motion.div>

          <motion.div variants={fadeUp}>
            <BloomCard className="p-3">
              <Illustration name="jardin-fleurs" className="h-36 rounded-2xl object-cover" />
              <div className="flex items-center justify-between px-1 pt-3 pb-1">
                <div>
                  <h3 className="text-lg/6 font-medium">Mon jardin Bloom</h3>
                  <p className="text-sm text-muted-foreground">5 fleurs écloses cette semaine</p>
                </div>
                <Button variant="secondary" size="icon" aria-label="Voir mon jardin">
                  <ChevronRightIcon strokeWidth={1.5} />
                </Button>
              </div>
            </BloomCard>
          </motion.div>
        </motion.div>

        <section className="mt-8 space-y-4">
          <SectionHeader title="Icônes" overline="Maison" href="#icones" />
          <BloomCard className="grid grid-cols-4 gap-4 text-center text-xs lg:grid-cols-11">
            {ICONS.map(([label, Icon]) => (
              <div key={label} className="flex flex-col items-center gap-2">
                <Icon className="size-8" />
                {label}
              </div>
            ))}
          </BloomCard>
        </section>

        <section className="mt-8 space-y-4">
          <SectionHeader title="Lune" />
          <BloomCard className="grid grid-cols-4 gap-4 text-center text-xs lg:grid-cols-8">
            {MOONS.map(([name, illumination, waxing]) => (
              <div key={name} className="flex flex-col items-center gap-2">
                <MoonPhase illumination={illumination} waxing={waxing} />
                {name}
              </div>
            ))}
          </BloomCard>
        </section>

        <section className="mt-8 space-y-4">
          <SectionHeader title="Minuteur bougie" />
          <BloomCard className="grid grid-cols-4 gap-4">
            {[1, 0.5, 0.1, 0].map((left) => (
              <CandleTimer key={left} left={left} burning className="mx-auto h-32" />
            ))}
          </BloomCard>
        </section>

        <section className="mt-8 space-y-4">
          <SectionHeader title="Surfaces" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
            {(["solid", "glass", "sky", "lavender", "gold", "orchid"] as const).map((variant) => (
              <BloomCard key={variant} variant={variant}>
                <p className="font-semibold">{variant}</p>
                {variant !== "gold" && variant !== "orchid" && (
                  <p className="text-sm text-muted-foreground">Texte secondaire</p>
                )}
              </BloomCard>
            ))}
          </div>
        </section>

        <section className="mt-8 space-y-4">
          <SectionHeader title="Contrôles" />
          <Tabs defaultValue="semaine">
            <TabsList className="w-full">
              <TabsTrigger value="jour">Jour</TabsTrigger>
              <TabsTrigger value="semaine">Semaine</TabsTrigger>
              <TabsTrigger value="mois">Mois</TabsTrigger>
            </TabsList>
          </Tabs>
          <BloomCard className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg">Commencer</Button>
              <Button variant="secondary">Plus tard</Button>
              <Button variant="outline">
                <BookOpenIcon data-icon="inline-start" strokeWidth={1.5} /> Lire
              </Button>
              <Button variant="ghost">Passer</Button>
              <Button variant="destructive">Supprimer</Button>
              <Button size="sm">Petit</Button>
              <Button disabled>Inactif</Button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="kit-email">Ton e-mail</Label>
              <Input id="kit-email" type="email" placeholder="toi@exemple.fr" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="kit-note">Une pensée</Label>
              <Textarea id="kit-note" placeholder="Écris ce qui te vient…" />
            </div>
            <label className="flex min-h-11 items-center justify-between">
              Rappels doux <Switch defaultChecked />
            </label>
            <label className="flex min-h-11 items-center justify-between">
              Sons <Switch />
            </label>
          </BloomCard>
        </section>

        <section className="mt-8 grid gap-4 lg:grid-cols-2 lg:items-start">
          <BloomCard>
            <EmptyState
              illustration="lettre"
              title="Ta page est blanche"
              description="Écris tes premiers mots, même trois suffisent."
              action={<Button>Écrire</Button>}
            />
          </BloomCard>
          <SkeletonGroup className="space-y-4">
            <ChecklistSkeleton />
            <CardSkeleton />
          </SkeletonGroup>
        </section>

        <section className="mt-8 space-y-4">
          <SectionHeader title="Illustrations" />
          <div className="columns-2 gap-4 lg:columns-4">
            {(Object.keys(illustrations) as IllustrationName[]).map((name) => (
              <figure key={name} className="mb-4 break-inside-avoid">
                <Illustration name={name} sizes="240px" className="rounded-2xl" />
                <figcaption className="pt-1 text-xs">{name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
