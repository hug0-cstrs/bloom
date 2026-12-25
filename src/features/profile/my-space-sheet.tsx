"use client";

import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { SignOutSheet } from "@/features/auth/sign-out-sheet";
import { CitySheet } from "@/features/weather/city-sheet";
import { MORE } from "@/lib/navigation";
import { themeAt, type ThemeChoice } from "@/lib/theme-choice";
import { showTheme } from "@/lib/themes";
import { syncTheme } from "./actions";
import { ThemePicker } from "./theme-picker";

export function MySpaceSheet({
  name,
  choice,
  themeOutdated,
  city,
}: {
  name: string;
  choice: ThemeChoice;
  /** Le thème a été changé depuis un autre appareil. */
  themeOutdated: boolean;
  city: string | null;
}) {
  const [open, setOpen] = useState(false);
  const { theme, autoNight, timeZone } = choice;
  const initial = name.trim().charAt(0).toUpperCase() || "✦";

  useEffect(() => {
    if (!themeOutdated) return;
    showTheme(themeAt({ theme, autoNight, timeZone }, new Date()));
    void syncTheme({}).catch(() => undefined);
  }, [theme, autoNight, timeZone, themeOutdated]);

  return (
    <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
      <DrawerTrigger
        render={<Button variant="ghost" className="bg-glass p-1 shadow-soft lg:pr-5" />}
      >
        <Avatar initial={initial} />
        {name && <span className="hidden max-w-40 truncate lg:inline">{name}</span>}
        <span className="sr-only">Mon espace</span>
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-6 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div className="flex items-center gap-3">
            <Avatar initial={initial} />
            <div className="min-w-0">
              <DrawerTitle className="truncate">{name || "Mon espace"}</DrawerTitle>
              <DrawerDescription>Ton espace enchanté</DrawerDescription>
            </div>
          </div>
          <nav aria-label="Mon espace" className="lg:hidden">
            <ul className="divide-y divide-border">
              {MORE.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-13 items-center gap-3 rounded-xl text-base"
                  >
                    <Icon strokeWidth={1.5} className="size-5 text-muted-foreground" />
                    <span className="flex-1">{label}</span>
                    <ChevronRightIcon className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ThemePicker current={choice} />
          <CitySheet city={city} />
          <SignOutSheet />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function Avatar({ initial }: { initial: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lavender font-display text-lg text-foreground ring-2 ring-gold"
    >
      {initial}
    </span>
  );
}
