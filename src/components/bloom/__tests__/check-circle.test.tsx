import { render, waitFor } from "@testing-library/react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { CheckCircle } from "../check-circle";
import { SortableList } from "../sortable-list";

/** Les listes où vit la case : la journée du Planning et « À planifier ». */
const LISTS: Record<string, (check: ReactNode) => ReactNode> = {
  "hors d'une liste": (check) => check,
  "dans une liste animée": (check) => (
    <AnimatePresence initial={false}>
      <motion.div key="a">{check}</motion.div>
    </AnimatePresence>
  ),
  "dans une liste à ranger": (check) => (
    <SortableList items={[{ id: "a" }]} label={() => "Pain"} onReorder={vi.fn()}>
      {() => check}
    </SortableList>
  ),
};

describe("CheckCircle, sur un écran gardé en mémoire par Next", () => {
  it.each(
    Object.entries(LISTS).flatMap(([name, list]) =>
      [true, false].map((checked) => ({ name, list, checked })),
    ),
  )("$name : suit une coche faite ailleurs (faite : $checked)", async ({ list, checked }) => {
    const screen = (mode: "visible" | "hidden", on: boolean) => (
      <Activity mode={mode}>
        {list(<CheckCircle aria-label="Pain" checked={on} onCheckedChange={vi.fn()} />)}
      </Activity>
    );
    const { container, rerender } = render(screen("visible", !checked));
    const opacities = () =>
      [".bg-gold", "[role=checkbox] path"].map(
        (part) => container.querySelector<SVGElement>(part)!.style.opacity,
      );
    const drawn = (on: boolean) => (on ? ["1", "1"] : ["0", "0"]);
    expect(opacities()).toEqual(drawn(!checked));

    rerender(screen("hidden", !checked));
    rerender(screen("hidden", checked));
    rerender(screen("visible", checked));
    await waitFor(() => expect(opacities()).toEqual(drawn(checked)), { timeout: 3000 });
  });
});
