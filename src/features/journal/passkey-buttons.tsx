"use client";

import type { PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/server";
import { FingerprintIcon, ScanFaceIcon, SmartphoneIcon } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/features/auth/form-kit";
import { MESSAGES } from "@/features/auth/logic";
import { addPasskey, openWithPasskey, recallPasskey, requestPasskey } from "./passkey-actions";
import { canUsePasskey, createPasskey, signWithPasskey } from "./passkey-client";
import { DEVICE_TEXT, type Device } from "./passkey-device";

const ICONS = { iphone: ScanFaceIcon, android: FingerprintIcon, other: SmartphoneIcon };

const CANCELLED = "Rien n'a changé. Réessaie quand tu veux.";
const NOT_OPENED = "Ça n'a pas fonctionné. Réessaie, ou écris ton mot de passe.";

const noSubscription = () => () => {};
/** Avant que la page soit prête, un toucher serait perdu. */
const useReady = () =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

/** La demande est renouvelée avant ses cinq minutes de validité. */
const RENEW_MS = 4 * 60 * 1000;

/**
 * La demande est prête avant le toucher : iOS n'affiche Face ID que si rien ne s'intercale entre
 * les deux.
 */
export function OpenWithPasskey({ device, onOpen }: { device: Device; onOpen: () => void }) {
  const ready = useReady();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const request = useRef<ReturnType<typeof requestPasskey>>(null);
  const Icon = ICONS[device];

  useEffect(() => {
    function renew() {
      if (document.visibilityState === "visible") request.current = requestPasskey({});
    }
    renew();
    const timer = setInterval(renew, RENEW_MS);
    document.addEventListener("visibilitychange", renew);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", renew);
    };
  }, []);

  function open() {
    if (pending) return;
    setError(undefined);
    startTransition(async () => {
      try {
        const asked = await (request.current ??= requestPasskey({}));
        if (!asked.ok) {
          request.current = null;
          return setError(asked.error);
        }
        const answer = await signWithPasskey(asked.data).catch(() => null);
        if (!answer) return setError(NOT_OPENED);
        // Une demande ne sert qu'une fois.
        request.current = null;
        const result = await openWithPasskey(answer);
        if (result.ok) onOpen();
        else setError(result.error);
      } catch {
        request.current = null;
        setError(navigator.onLine ? NOT_OPENED : MESSAGES.network);
      }
    });
  }

  return (
    <div className="space-y-4">
      <FormError>{error}</FormError>
      <Button
        size="lg"
        disabled={!ready}
        aria-disabled={pending}
        onClick={open}
        className="w-full disabled:opacity-70 aria-disabled:opacity-70"
      >
        <Icon aria-hidden="true" />
        {pending ? "Un instant…" : DEVICE_TEXT[device].open}
      </Button>
    </div>
  );
}

/** Après le mot de passe. Rien ne s'affiche si l'appareil ne sait pas reconnaître la personne. */
export function AddPasskey({
  device,
  options,
  onAdded,
  unavailable,
}: {
  device: Device;
  options: PublicKeyCredentialCreationOptionsJSON;
  onAdded: () => void;
  /** Dit à la place du bouton. */
  unavailable?: string;
}) {
  const [able, setAble] = useState<boolean>();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const Icon = ICONS[device];

  useEffect(() => {
    let current = true;
    void canUsePasskey().then((can) => current && setAble(can));
    return () => {
      current = false;
    };
  }, []);

  function add() {
    if (pending) return;
    setError(undefined);
    startTransition(async () => {
      try {
        const answer = await createPasskey(options).catch((problem: unknown) => {
          if (problem instanceof DOMException && problem.name === "InvalidStateError") return null;
          return undefined;
        });
        if (answer === undefined) return setError(CANCELLED);
        const result = await (answer ? addPasskey(answer) : recallPasskey({}));
        if (result.ok) onAdded();
        else setError(result.error);
      } catch {
        setError(navigator.onLine ? MESSAGES.unexpected : MESSAGES.network);
      }
    });
  }

  if (able === undefined) return null;
  if (!able) return unavailable && <p className="text-muted-foreground">{unavailable}</p>;
  return (
    <div className="space-y-4">
      <FormError>{error}</FormError>
      <Button
        size="lg"
        aria-disabled={pending}
        onClick={add}
        className="w-full aria-disabled:opacity-70"
      >
        <Icon aria-hidden="true" />
        {pending ? "Un instant…" : DEVICE_TEXT[device].add}
      </Button>
    </div>
  );
}
