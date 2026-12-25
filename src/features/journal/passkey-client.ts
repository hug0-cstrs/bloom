import type { PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/server";
import type { NewPasskey, PasskeyAnswer } from "./passkey-schemas";
import type { PasskeyRequest } from "./passkeys";

/* Côté navigateur de WebAuthn. `parseCreationOptionsFromJSON()` et `toJSON()` feraient ce travail,
   mais manquent aux iPhone d'avant iOS 18.4. */

function toBytes(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function toText(buffer: ArrayBuffer): string {
  const binary = Array.from(new Uint8Array(buffer), (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** L'appareil sait-il reconnaître la personne (visage, empreinte ou code) ? */
export async function canUsePasskey(): Promise<boolean> {
  if (typeof PublicKeyCredential === "undefined") return false;
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
}

/** À appeler directement dans un toucher : iOS refuse sinon d'afficher Face ID. */
export async function createPasskey(
  options: PublicKeyCredentialCreationOptionsJSON,
): Promise<NewPasskey> {
  const credential = (await navigator.credentials.create({
    publicKey: {
      rp: options.rp,
      user: { ...options.user, id: toBytes(options.user.id) },
      challenge: toBytes(options.challenge),
      pubKeyCredParams: options.pubKeyCredParams,
      timeout: options.timeout,
      attestation: "none",
      authenticatorSelection: options.authenticatorSelection,
      excludeCredentials: options.excludeCredentials?.map(({ id }) => ({
        type: "public-key",
        id: toBytes(id),
        transports: ["internal"],
      })),
    },
  })) as PublicKeyCredential;
  const response = credential.response as AuthenticatorAttestationResponse;
  return {
    id: toText(credential.rawId),
    clientDataJSON: toText(response.clientDataJSON),
    attestationObject: toText(response.attestationObject),
  };
}

/** À appeler directement dans un toucher, comme `createPasskey()`. */
export async function signWithPasskey(request: PasskeyRequest): Promise<PasskeyAnswer> {
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: toBytes(request.challenge),
      rpId: request.rpId,
      userVerification: "required",
      timeout: 60_000,
      allowCredentials: request.ids.map((id) => ({
        type: "public-key",
        id: toBytes(id),
        transports: ["internal"],
      })),
    },
  })) as PublicKeyCredential;
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: toText(credential.rawId),
    clientDataJSON: toText(response.clientDataJSON),
    authenticatorData: toText(response.authenticatorData),
    signature: toText(response.signature),
  };
}
