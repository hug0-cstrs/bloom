"use client";

import { cn } from "cn";
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon } from "lucide-react";
import { AnimatePresence, Reorder, useDragControls } from "motion/react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { spring } from "@/lib/motion";
import { moveId } from "@/lib/utils";

/**
 * Liste à ranger de trois façons : glisser la poignée, les flèches du clavier, ou toucher
 * la poignée puis Monter et Descendre. `onReorder` reçoit le nouvel ordre au relâcher.
 */
export function SortableList<T extends { id: string }>({
  items,
  label,
  onReorder,
  lead,
  className = "space-y-3",
  children,
}: {
  items: T[];
  /** Nom de l'élément, pour la poignée et l'annonce de sa nouvelle place. */
  label: (item: T) => string;
  onReorder: (ids: string[]) => void;
  /** Colonne avant la poignée, par exemple l'heure vide du planning. */
  lead?: ReactNode;
  className?: string;
  children: (item: T) => ReactNode;
}) {
  const ids = items.map((item) => item.id);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const shown = (draft ?? ids).flatMap((id) => items.find((item) => item.id === id) ?? []);

  function drop() {
    setDraft(null);
    if (draft && draft.join() !== ids.join()) onReorder(draft);
  }

  function move(item: T, step: -1 | 1) {
    const next = moveId(ids, item.id, step);
    if (next === ids) return;
    onReorder(next);
    setMessage(`${label(item)}, position ${next.indexOf(item.id) + 1} sur ${next.length}`);
  }

  return (
    <>
      <Reorder.Group
        as="ol"
        axis="y"
        values={shown.map((item) => item.id)}
        onReorder={setDraft}
        className={className}
      >
        <AnimatePresence initial={false}>
          {shown.map((item, index) => (
            <SortableRow
              key={item.id}
              id={item.id}
              label={label(item)}
              index={index}
              count={shown.length}
              lead={lead}
              opened={opened === item.id}
              onOpenedChange={(open) => setOpened(open ? item.id : null)}
              onMove={(step) => move(item, step)}
              onDrop={drop}
            >
              {children(item)}
            </SortableRow>
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
    </>
  );
}

function SortableRow({
  id,
  label,
  index,
  count,
  lead,
  opened,
  onOpenedChange,
  onMove,
  onDrop,
  children,
}: {
  id: string;
  label: string;
  index: number;
  count: number;
  lead: ReactNode;
  opened: boolean;
  onOpenedChange: (opened: boolean) => void;
  onMove: (step: -1 | 1) => void;
  onDrop: () => void;
  children: ReactNode;
}) {
  const controls = useDragControls();
  const handle = useRef<HTMLButtonElement>(null);
  const dragged = useRef(false);
  const keepFocus = useRef(false);

  // Déplacer la ligne dans la page lui fait perdre le focus.
  useLayoutEffect(() => {
    if (keepFocus.current) handle.current?.focus();
    keepFocus.current = false;
  }, [index]);

  function onKeyDown(event: KeyboardEvent) {
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : null;
    if (!step) return;
    event.preventDefault();
    const inside = index + step >= 0 && index + step < count;
    keepFocus.current = inside;
    if (inside) onMove(step);
  }

  const canMove = count > 1;
  const open = opened && canMove;

  return (
    <Reorder.Item
      value={id}
      // Motion rendrait la ligne entière atteignable au clavier, sans nom ni enregistrement : la
      // poignée suffit.
      tabIndex={undefined}
      layout="position"
      dragListener={false}
      dragControls={controls}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={onDrop}
      exit={{ opacity: 0 }}
      transition={spring.ui}
      className="relative flex gap-3"
    >
      {(lead || canMove) && (
        <div className={cn("flex shrink-0 items-start pt-4", lead ? "w-14" : "-ml-3 w-11")}>
          {lead}
          {canMove && (
            <button
              ref={handle}
              type="button"
              aria-label={`Déplacer : ${label}`}
              aria-expanded={open}
              onPointerDown={(event) => {
                dragged.current = false;
                controls.start(event);
              }}
              onKeyDown={onKeyDown}
              onClick={() => {
                // Le relâcher d'un glissement n'ouvre pas les boutons.
                if (!dragged.current) onOpenedChange(!opened);
                dragged.current = false;
              }}
              className="flex size-11 cursor-grab touch-none items-center justify-center rounded-full text-muted-foreground active:cursor-grabbing"
            >
              <GripVerticalIcon className="size-5" />
            </button>
          )}
        </div>
      )}
      <div className="min-w-0 flex-1">
        {children}
        {open && (
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" disabled={index === 0} onClick={() => onMove(-1)}>
              <ArrowUpIcon />
              Monter
            </Button>
            <Button variant="secondary" disabled={index === count - 1} onClick={() => onMove(1)}>
              <ArrowDownIcon />
              Descendre
            </Button>
          </div>
        )}
      </div>
    </Reorder.Item>
  );
}
