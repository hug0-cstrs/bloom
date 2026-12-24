"use client";

import { cn } from "cn";
import {
  ArrowUpIcon,
  BellIcon,
  BookOpenIcon,
  CircleCheckIcon,
  DropletIcon,
  SparklesIcon,
  SunIcon,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoodPicker } from "@/features/checkins/mood-picker";
import type { MoodId } from "@/features/checkins/moods";
import { addToHabit } from "@/features/habits/add";
import { HabitRow } from "@/features/habits/habit-row";
import { clampValue } from "@/features/habits/logic";
import type { Habit } from "@/features/habits/queries";
import { TapUndo } from "@/features/habits/tap-undo";
import { newEntryPath } from "@/features/journal/logic";
import { saveReminder } from "@/features/reminders/actions";
import { describeSchedule } from "@/features/reminders/logic";
import { ReminderEditor } from "@/features/reminders/reminder-editor";
import { createTask } from "@/features/tasks/actions";
import type { LocalDate } from "@/lib/dates";
import { OFFLINE } from "@/lib/notify";
import { useCloseQuickAdd, useOpenTask } from "./quick-add";

type Section = "habits" | "mood" | "reminder";

/** Contenu de l'ajout rapide. Seule la feuille d'une tâche complète s'ouvre par-dessus. */
export function QuickAddPanel({
  date,
  mood,
  water,
  habits,
}: {
  date: LocalDate;
  mood: MoodId | null;
  /** `null` : pas d'hydratation prévue aujourd'hui. */
  water: Habit | null;
  habits: Habit[];
}) {
  const sectionId = useId();
  const openTask = useOpenTask();
  const close = useCloseQuickAdd();
  const router = useRouter();
  const [section, setSection] = useState<Section | null>(null);

  const [glasses, addGlass] = useOptimistic(water?.value ?? 0, (current, delta: number) =>
    clampValue(current + delta),
  );
  const [canUndoGlass, setCanUndoGlass] = useState(false);

  function changeWater(delta: 1 | -1) {
    if (!water) return;
    setCanUndoGlass(delta === 1);
    startTransition(async () => {
      addGlass(delta);
      if (!(await addToHabit({ ...water, value: glasses }, date, delta))) setCanUndoGlass(false);
    });
  }

  const toggle = (id: Section) => ({
    "aria-expanded": section === id,
    "aria-controls": section === id ? sectionId : undefined,
    onClick: () => setSection(section === id ? null : id),
  });

  return (
    <div className="space-y-5">
      <Thought />
      <ul className="grid grid-cols-3 gap-3">
        <Tile
          icon={CircleCheckIcon}
          label="Tâche"
          color="bg-gold/25"
          onClick={() => openTask({ dueDate: date, isPriority: false })}
        />
        {habits.length > 0 && (
          <Tile icon={SparklesIcon} label="Habitude" color="bg-lavender" {...toggle("habits")} />
        )}
        {water && (
          <Tile
            icon={DropletIcon}
            label="Verre d'eau"
            detail={`${glasses}/${water.target}`}
            color="bg-sky"
            onClick={() => changeWater(1)}
          />
        )}
        <Tile icon={SunIcon} label="Humeur" color="bg-gold/25" {...toggle("mood")} />
        <Tile
          icon={BookOpenIcon}
          label="Note au journal"
          color="bg-orchid/30"
          onClick={() => {
            close();
            router.push(newEntryPath("note"));
          }}
        />
        <Tile icon={BellIcon} label="Rappel" color="bg-sky" {...toggle("reminder")} />
      </ul>
      {water && canUndoGlass && (
        <TapUndo habit={{ ...water, value: glasses }} onUndo={() => changeWater(-1)} />
      )}
      {section && (
        <div id={sectionId} className="animate-in duration-300 ease-soft fade-in">
          {section === "mood" ? (
            <MoodPicker date={date} mood={mood} question="Comment te sens-tu ?" />
          ) : section === "reminder" ? (
            <FreeReminder date={date} />
          ) : (
            <HabitRow date={date} habits={habits} />
          )}
        </div>
      )}
    </div>
  );
}

/** Une pensée, un envoi. La feuille reste ouverte pour la suivante. */
function Thought() {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [pending, startSaving] = useTransition();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Un second envoi pendant le premier créerait la tâche en double.
    if (pending || !input.current) return;
    const field = input.current;
    const title = field.value.trim();
    if (!title) {
      setMessage({ text: "Écris d'abord quelques mots.", failed: true });
      field.focus();
      return;
    }
    setMessage(null);
    startSaving(async () => {
      const result = await createTask({
        title,
        notes: null,
        dueDate: null,
        dueTime: null,
        isPriority: false,
      }).catch(() => null);
      if (!result?.ok) {
        setMessage({ text: result?.error ?? OFFLINE, failed: true });
        return;
      }
      // Ce qui a été écrit pendant l'envoi n'est pas effacé.
      if (field.value.trim() === title) field.value = "";
      setMessage({ text: "C'est noté dans « À planifier ».", failed: false });
    });
  }

  return (
    <form onSubmit={save} noValidate>
      <label htmlFor={id} className="sr-only">
        Qu&apos;as-tu en tête{"\u202F"}?
      </label>
      <div className="flex items-center gap-2">
        <Input
          ref={input}
          id={id}
          name="title"
          placeholder={"Qu'as-tu en tête\u202F?"}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="send"
          aria-describedby={`${id}-status`}
        />
        <Button type="submit" size="icon" aria-label="Ajouter la tâche" aria-disabled={pending}>
          <ArrowUpIcon />
        </Button>
      </div>
      <p
        id={`${id}-status`}
        role="status"
        className={cn(
          "mt-2 px-1 text-sm empty:hidden",
          message?.failed ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {message?.text}
      </p>
    </form>
  );
}

/** Rappel libre : son titre, son moment. Le formulaire revient vide pour le suivant. */
function FreeReminder({ date }: { date: LocalDate }) {
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState("");
  // Proposition : l'heure pleine qui suit, le jour affiché (au plus tard 23 h 59).
  const [time] = useState(() => {
    const next = new Date().getHours() + 1;
    return next > 23 ? "23:59" : `${String(next).padStart(2, "0")}:00`;
  });

  return (
    <div className="space-y-3">
      <ReminderEditor
        key={round}
        withTitle
        initial={{ kind: "once", date, time }}
        submitLabel="Créer le rappel"
        onSubmit={async (title, schedule) => {
          const result = await saveReminder({ title, source: null, schedule }).catch(() => null);
          if (!result?.ok) return result?.error ?? OFFLINE;
          setSaved(`C'est prévu : ${describeSchedule(schedule).toLowerCase()}.`);
          setRound((value) => value + 1);
          return null;
        }}
      />
      <p role="status" className="px-1 text-sm text-muted-foreground empty:hidden">
        {saved}
      </p>
    </div>
  );
}

function Tile({
  icon: Icon,
  label,
  detail,
  color,
  ...props
}: {
  icon: LucideIcon;
  label: string;
  detail?: string;
  color: string;
  onClick?: () => void;
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
}) {
  return (
    <li className="grid animate-in duration-300 ease-soft fill-mode-both fade-in slide-in-from-bottom-2 nth-2:delay-30 nth-3:delay-60 nth-4:delay-90 nth-5:delay-120 nth-6:delay-150">
      <button
        type="button"
        className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-3xl border border-border/60 bg-card px-2 py-3 text-center text-sm font-semibold text-card-foreground shadow-soft transition-[scale,border-color] active:scale-96 aria-expanded:border-gold"
        {...props}
      >
        <span className={cn("flex size-11 items-center justify-center rounded-full", color)}>
          <Icon strokeWidth={1.5} className="size-5.5" />
        </span>
        <span>
          {label}
          {detail && (
            <span className="block text-xs font-medium text-muted-foreground tabular-nums">
              {detail}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
