"use client";

import { ChevronRightIcon, type LucideIcon } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OFFLINE, succeeds } from "@/lib/notify";
import { findCities, updateCity } from "./actions";
import type { City, CityMatch } from "./schemas";

/** Réglage « Ma ville ». La recherche part au clic, jamais pendant la frappe. */
export function CitySheet({
  city,
  triggerClassName = "flex min-h-13 w-full items-center gap-3 rounded-xl text-left text-base",
  icon: Icon,
}: {
  city: string | null;
  triggerClassName?: string;
  icon?: LucideIcon;
}) {
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<CityMatch[]>([]);
  const [message, setMessage] = useState("");
  const [searching, startSearch] = useTransition();
  const [saving, startSaving] = useTransition();
  const pending = searching || saving;

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) {
      setMatches([]);
      setMessage("");
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("search")).trim();
    if (text.length < 2) {
      setMatches([]);
      setMessage("Écris au moins 2 lettres.");
      return;
    }
    startSearch(async () => {
      const result = await findCities({ search: text }).catch(() => null);
      const found = result?.ok ? result.data : [];
      setMatches(found);
      if (!result?.ok) setMessage(result?.error ?? OFFLINE);
      else if (found.length === 0) setMessage("Aucune ville à ce nom. Vérifie l'orthographe.");
      else setMessage(found.length > 1 ? `${found.length} villes trouvées` : "1 ville trouvée");
    });
  }

  function save(next: City | null) {
    startSaving(async () => {
      if (await succeeds(updateCity({ city: next }))) setOpen(false);
    });
  }

  return (
    <Drawer showSwipeHandle open={open} onOpenChange={changeOpen}>
      <DrawerTrigger render={<button type="button" className={triggerClassName} />}>
        {Icon && (
          <Icon
            aria-hidden="true"
            strokeWidth={1.5}
            className="size-5 shrink-0 text-muted-foreground"
          />
        )}
        <span className="flex-1">Ma ville</span>
        <span className="max-w-40 truncate text-sm text-muted-foreground">{city ?? "Aucune"}</span>
        <ChevronRightIcon className="size-4 text-muted-foreground" />
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        {/* Feuille haute : le champ et les résultats restent au-dessus du clavier. */}
        <div className="h-[80dvh] space-y-5 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div className="space-y-1">
            <DrawerTitle>Ma ville</DrawerTitle>
            <DrawerDescription>
              Pour voir le ciel du jour sur ta page d&apos;accueil. C&apos;est facultatif, et Bloom
              ne lit jamais la position de ton appareil.
            </DrawerDescription>
          </div>
          <form onSubmit={search} className="space-y-2">
            <Label htmlFor="city-search">Chercher une ville</Label>
            <div className="flex gap-2">
              <Input
                id="city-search"
                name="search"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={80}
                placeholder="Lyon"
                className="flex-1"
              />
              <Button type="submit" disabled={pending} className="h-12">
                {searching ? "Un instant…" : "Chercher"}
              </Button>
            </div>
          </form>
          <p role="status" className="text-sm text-muted-foreground empty:hidden">
            {message}
          </p>
          {matches.length > 0 && (
            <ul className="divide-y divide-border">
              {matches.map(({ id, region, ...match }) => (
                <li key={id}>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => save(match)}
                    className="min-h-13 w-full rounded-xl py-2 text-left disabled:opacity-50"
                  >
                    <span className="block font-semibold">{match.name}</span>
                    <span className="block text-sm text-muted-foreground">{region}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {city && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => save(null)}
              className="w-full bg-card"
            >
              Effacer {city}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            Météo et villes :{" "}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              Open-Meteo
            </a>{" "}
            (CC BY 4.0), d&apos;après{" "}
            <a
              href="https://www.geonames.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              GeoNames
            </a>
            .
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
