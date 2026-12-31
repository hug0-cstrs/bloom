"use client";

import { cn } from "cn";
import { BookmarkIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { spring } from "@/lib/motion";
import { isActive, SECTIONS, SETTINGS, TABS, type NavItem } from "@/lib/navigation";
import { MoonIcon } from "./icons";

/** Navigation mobile : pilule flottante, au-dessus de la barre d'accueil de l'iPhone. `add` : le ＋. */
export function TabBar({ add }: { add: ReactNode }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigation principale"
      data-tab-bar=""
      className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 mx-auto max-w-[448px] rounded-full bg-glass shadow-float backdrop-blur-xl lg:hidden"
    >
      <ul className="grid h-16 grid-cols-5 items-center px-2">
        {TABS.slice(0, 2).map((item) => (
          <Tab key={item.href} item={item} active={isActive(item.href, pathname)} />
        ))}
        <li className="flex justify-center">{add}</li>
        {TABS.slice(2).map((item) => (
          <Tab key={item.href} item={item} active={isActive(item.href, pathname)} />
        ))}
      </ul>
    </nav>
  );
}

function Tab({ item: { href, label, icon: Icon }, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] transition-colors",
          active ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
        )}
      >
        <Icon strokeWidth={active ? 2 : 1.5} className="size-5.5" />
        {label}
        {active && (
          <motion.span
            layoutId="tab-light"
            transition={spring.ui}
            className="absolute bottom-0.5 size-1.5 rounded-full bg-gold"
          />
        )}
      </Link>
    </li>
  );
}

/** Navigation desktop, façon table des matières. */
export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-66 flex-col gap-6 overflow-y-auto border-r border-sidebar-border bg-sidebar/80 px-5 py-7 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-3 px-2">
        <span className="flex size-10 items-center justify-center rounded-full bg-lavender">
          <MoonIcon className="size-5" />
        </span>
        <span className="type-section">Bloom</span>
      </div>
      <nav aria-label="Navigation principale">
        <ul className="space-y-1">
          {SECTIONS.map((item) => (
            <SidebarLink key={item.href} item={item} active={isActive(item.href, pathname)} />
          ))}
        </ul>
        <ul className="mt-4 border-t border-sidebar-border pt-4">
          <SidebarLink item={SETTINGS} active={isActive(SETTINGS.href, pathname)} />
        </ul>
      </nav>
    </aside>
  );
}

function SidebarLink({
  item: { href, label, icon: Icon },
  active,
}: {
  item: NavItem;
  active: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-11 items-center gap-3 rounded-2xl px-4 text-[0.9375rem] transition-colors",
          active
            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
            : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground",
        )}
      >
        <Icon strokeWidth={1.5} className="size-5" />
        {label}
        {active && (
          <BookmarkIcon aria-hidden="true" className="ml-auto size-5 fill-gold stroke-none" />
        )}
      </Link>
    </li>
  );
}
