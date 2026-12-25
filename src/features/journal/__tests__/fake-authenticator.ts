import { createHash, createSign, generateKeyPairSync, randomBytes } from "node:crypto";

/** Un appareil de test : il signe vraiment, avec une clé P-256, comme Face ID le ferait. */

type Cbor = number | string | Buffer | Cbor[] | Map<number | string, Cbor>;

function head(type: number, size: number): Buffer {
  if (size < 24) return Buffer.from([(type << 5) | size]);
  if (size < 256) return Buffer.from([(type << 5) | 24, size]);
  return Buffer.from([(type << 5) | 25, size >> 8, size & 255]);
}

function cbor(value: Cbor): Buffer {
  if (typeof value === "number") return value >= 0 ? head(0, value) : head(1, -1 - value);
  if (typeof value === "string") return Buffer.concat([head(3, value.length), Buffer.from(value)]);
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  if (Array.isArray(value)) return Buffer.concat([head(4, value.length), ...value.map(cbor)]);
  const pairs = [...value].flatMap(([key, item]) => [cbor(key), cbor(item)]);
  return Buffer.concat([head(5, value.size), ...pairs]);
}

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest();
const text = (data: Buffer) => data.toString("base64url");

const PRESENT = 0x01;
const VERIFIED = 0x04;
const HAS_KEY = 0x40;

export type Ceremony = { origin?: string; rpId?: string; verified?: boolean; counter?: number };

export function fakeAuthenticator(site = "https://bloom.example") {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const { x, y } = publicKey.export({ format: "jwk" });
  const id = randomBytes(20);
  const cose = new Map<number, Cbor>([
    [1, 2],
    [3, -7],
    [-1, 1],
    [-2, Buffer.from(x!, "base64url")],
    [-3, Buffer.from(y!, "base64url")],
  ]);

  const clientData = (type: string, challenge: string, origin = site) =>
    Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));

  function authenticatorData(
    { rpId = new URL(site).hostname, verified = true, counter = 0 }: Ceremony,
    key?: Buffer,
  ) {
    const flags = PRESENT | (verified ? VERIFIED : 0) | (key ? HAS_KEY : 0);
    const count = Buffer.alloc(4);
    count.writeUInt32BE(counter);
    return Buffer.concat([
      sha256(rpId),
      Buffer.from([flags]),
      count,
      ...(key ? [Buffer.alloc(16), Buffer.from([0, id.length]), id, key] : []),
    ]);
  }

  return {
    id: text(id),
    create(
      challenge: string,
      ceremony: Ceremony & { format?: string; statement?: Map<string, Cbor> } = {},
    ) {
      const attestation = new Map<string, Cbor>([
        ["fmt", ceremony.format ?? "none"],
        ["attStmt", ceremony.statement ?? new Map()],
        ["authData", authenticatorData(ceremony, cbor(cose))],
      ]);
      return {
        id: text(id),
        clientDataJSON: text(clientData("webauthn.create", challenge, ceremony.origin)),
        attestationObject: text(cbor(attestation)),
      };
    },
    sign(challenge: string, ceremony: Ceremony = {}) {
      const client = clientData("webauthn.get", challenge, ceremony.origin);
      const data = authenticatorData(ceremony);
      const signature = createSign("SHA256")
        .update(Buffer.concat([data, sha256(client)]))
        .sign(privateKey);
      return {
        id: text(id),
        clientDataJSON: text(client),
        authenticatorData: text(data),
        signature: text(signature),
      };
    },
  };
}
