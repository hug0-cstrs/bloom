"use client";

import { cn } from "cn";
import {
  BookLockIcon,
  ClockIcon,
  DownloadIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  PaletteIcon,
  SmartphoneIcon,
  UserIcon,
} from "lucide-react";
import {
  useId,
  useState,
  useSyncExternalStore,
  useTransition,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ExportPanel } from "@/features/account/export-panel";
import { ChangeEmailForm, ChangePasswordForm, DeleteAccountForm } from "@/features/auth/forms";
import { JournalLockForm } from "@/features/journal/lock-forms";
import { reopenInstallGuide, subscribe } from "@/features/onboarding/store";
import { CitySheet } from "@/features/weather/city-sheet";
import { isTimeZone, timeZoneNames } from "@/lib/dates";
import { OFFLINE } from "@/lib/notify";
import { getPushSupport } from "@/lib/push/client";
import type { ThemeChoice } from "@/lib/theme-choice";
import { themeLabel } from "@/lib/themes";
import { updateDisplayName, updateTimeZone } from "./actions";
import { searchTimeZones, zoneCity } from "./logic";
import { DisplayNameSchema } from "./schemas";
import { ROW, RowContent, type RowContentProps } from "./settings-list";
import { ThemePicker } from "./theme-picker";

/** Ligne qui ouvre une feuille. `children` reçoit de quoi la refermer. */
function SettingsSheet({
  row,
  title,
  description,
  tall = false,
  children,
}: {
  row: RowContentProps;
  title: string;
  description?: ReactNode;
  /** Feuille haute : un champ et ses résultats restent au-dessus du clavier. */
  tall?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
        <DrawerTrigger render={<button type="button" className={ROW} />}>
          <RowContent {...row} />
        </DrawerTrigger>
        <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
          <div
            className={cn(
              "space-y-5 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6",
              tall && "h-[80dvh]",
            )}
          >
            <div className="space-y-1">
              <DrawerTitle>{title}</DrawerTitle>
              {description && <DrawerDescription>{description}</DrawerDescription>}
            </div>
            {children(() => setOpen(false))}
          </div>
        </DrawerContent>
      </Drawer>
    </li>
  );
}

/* ------------------------------------------------------------------ Compte */

export function NameSheet({ name }: { name: string }) {
  return (
    <SettingsSheet
      row={{ icon: UserIcon, label: "Prénom", value: name }}
      title="Ton prénom"
      description="C'est ainsi que Bloom t'appelle."
    >
      {(close) => <NameForm name={name} onDone={close} />}
    </SettingsSheet>
  );
}

function NameForm({ name, onDone }: { name: string; onDone: () => void }) {
  const id = useId();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = DisplayNameSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await updateDisplayName(parsed.data).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success("C'est noté.");
      onDone();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={id}>Prénom</Label>
        <Input
          id={id}
          name="displayName"
          defaultValue={name}
          autoComplete="given-name"
          maxLength={50}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Un instant…" : "Enregistrer"}
      </Button>
    </form>
  );
}

export function EmailSheet({
  email,
  pendingEmail,
}: {
  email: string;
  pendingEmail: string | null;
}) {
  return (
    <SettingsSheet
      row={{
        icon: MailIcon,
        label: "Adresse e-mail",
        detail: pendingEmail ? `En attente : ${pendingEmail}` : email,
      }}
      title="Changer d'adresse"
      description={
        pendingEmail
          ? `Un changement vers ${pendingEmail} attend encore tes deux confirmations. Tu peux aussi en demander un autre.`
          : "Un lien de confirmation partira à ton adresse actuelle et à la nouvelle."
      }
    >
      {() => <ChangeEmailForm />}
    </SettingsSheet>
  );
}

export function PasswordSheet({ email }: { email: string }) {
  return (
    <SettingsSheet
      row={{ icon: LockIcon, label: "Mot de passe" }}
      title="Changer de mot de passe"
      description="Tes autres appareils seront déconnectés."
      tall
    >
      {() => <ChangePasswordForm email={email} />}
    </SettingsSheet>
  );
}

/* ------------------------------------------------------------------ Univers */

export function ThemeSheet({ choice }: { choice: ThemeChoice }) {
  const [current, setCurrent] = useState(choice);
  return (
    <SettingsSheet
      row={{
        icon: PaletteIcon,
        label: "Thème",
        detail: current.autoNight && "Nuit étoilée de 21 h à 6 h",
        value: themeLabel(current.theme),
      }}
      title="Thème"
      description="L'ambiance de Bloom, sur tous tes appareils."
    >
      {() => <ThemePicker current={current} onChange={setCurrent} hideLegend />}
    </SettingsSheet>
  );
}

export function TimeZoneSheet({ timeZone }: { timeZone: string }) {
  return (
    <SettingsSheet
      row={{ icon: ClockIcon, label: "Fuseau horaire", value: zoneCity(timeZone) }}
      title="Fuseau horaire"
      description="Il décide quand commence ta journée et à quelle heure partent tes rappels."
      tall
    >
      {(close) => <TimeZonePicker current={timeZone} onDone={close} />}
    </SettingsSheet>
  );
}

/** « Ma ville », en ligne de la liste : l'icône, un composant, ne traverse pas la frontière serveur. */
export function CityRow({ city }: { city: string | null }) {
  return (
    <li>
      <CitySheet city={city} triggerClassName={ROW} icon={MapPinIcon} />
    </li>
  );
}

const noSubscription = () => () => {};
const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function TimeZonePicker({ current, onDone }: { current: string; onDone: () => void }) {
  const id = useId();
  const device = useSyncExternalStore(noSubscription, deviceTimeZone, () => null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const matches = searchTimeZones(timeZoneNames(), search);
  const suggestDevice = device && device !== current && isTimeZone(device);

  function choose(timeZone: string) {
    setError("");
    startTransition(async () => {
      const result = await updateTimeZone({ timeZone }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(`Fuseau horaire : ${zoneCity(timeZone)}.`);
      onDone();
    });
  }

  return (
    <div className="space-y-5">
      <p className="text-sm">
        Actuellement : <span className="font-semibold">{zoneCity(current)}</span>{" "}
        <span className="text-muted-foreground">({current})</span>
      </p>
      {suggestDevice && (
        <Button
          variant="outline"
          size="lg"
          disabled={pending}
          onClick={() => choose(device)}
          className="h-auto min-h-12 w-full py-3 whitespace-normal"
        >
          Utiliser celui de cet appareil : {zoneCity(device)}
        </Button>
      )}
      <div className="space-y-2">
        <Label htmlFor={id}>Chercher une ville</Label>
        <Input
          id={id}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={64}
          placeholder="Montréal, Tokyo…"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <p className="text-sm text-muted-foreground">
          Les fuseaux portent le nom d&apos;une grande ville : cherche la plus proche de toi.
        </p>
      </div>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <p role="status" className="sr-only">
        {search.trim().length >= 2 &&
          (matches.length > 0
            ? `${matches.length} fuseau${matches.length > 1 ? "x" : ""} trouvé${matches.length > 1 ? "s" : ""}`
            : "Aucun fuseau à ce nom")}
      </p>
      {search.trim().length >= 2 && matches.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Aucun fuseau à ce nom. Essaie une autre ville.
        </p>
      )}
      {matches.length > 0 && (
        <ul className="divide-y divide-border">
          {matches.map((zone) => (
            <li key={zone}>
              <button
                type="button"
                disabled={pending}
                aria-current={zone === current ? "true" : undefined}
                onClick={() => choose(zone)}
                className="min-h-13 w-full rounded-xl py-2 text-left disabled:opacity-50"
              >
                <span className="block font-semibold">{zoneCity(zone)}</span>
                <span className="block text-sm text-muted-foreground">{zone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------- Aide */

const needsInstall = () => getPushSupport() === "needs-install";

/** Seulement dans Safari sur iPhone : le guide revient, même après « Passer ». */
export function InstallRow() {
  const visible = useSyncExternalStore(subscribe, needsInstall, () => false);
  if (!visible) return null;
  return (
    <li>
      <button type="button" className={ROW} onClick={reopenInstallGuide}>
        <RowContent icon={SmartphoneIcon} label="Installer Bloom sur l'écran d'accueil" />
      </button>
    </li>
  );
}

/* ------------------------------------------------------------------ Mes données */

export function JournalLockSheet(props: ComponentProps<typeof JournalLockForm>) {
  return (
    <SettingsSheet
      row={{
        icon: BookLockIcon,
        label: "Verrou du journal",
        value: props.enabled ? "Activé" : "Désactivé",
      }}
      title="Verrou du journal"
    >
      {() => <JournalLockForm {...props} />}
    </SettingsSheet>
  );
}

export function ExportSheet() {
  return (
    <SettingsSheet
      row={{
        icon: DownloadIcon,
        label: "Exporter mes données",
        detail: "Un fichier avec tout ton contenu",
      }}
      title="Exporter mes données"
      description="Un fichier JSON avec tout ce que tu as confié à Bloom : routines, habitudes, journal, suivi et rappels. Garde-le où tu veux."
    >
      {() => <ExportPanel />}
    </SettingsSheet>
  );
}

/** Lien discret sous la déconnexion : ce geste ne doit pas se faire par mégarde. */
export function DeleteAccountSheet() {
  return (
    <Drawer showSwipeHandle>
      <DrawerTrigger
        render={
          <Button
            variant="ghost"
            className="mx-auto flex h-11 text-sm font-normal text-muted-foreground hover:text-destructive"
          />
        }
      >
        Supprimer mon compte
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="max-h-[85dvh] space-y-6 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div className="space-y-2">
            <DrawerTitle>Supprimer ton compte ?</DrawerTitle>
            <DrawerDescription className="text-pretty">
              Tout ce que tu as confié à Bloom sera effacé pour toujours : routines, habitudes,
              journal, suivi, rappels. Il n&apos;y aura pas de retour possible.
            </DrawerDescription>
          </div>
          <section
            aria-labelledby="delete-export"
            className="space-y-3 rounded-3xl border border-border bg-muted/60 p-4"
          >
            <h3 id="delete-export" className="text-sm font-medium">
              Avant de partir, garde une copie
            </h3>
            <ExportPanel />
          </section>
          <DeleteAccountForm />
          <DrawerClose render={<Button variant="ghost" size="lg" className="w-full" />}>
            Garder mon compte
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
