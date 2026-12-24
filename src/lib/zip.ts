/** Table du CRC-32, le contrôle d'intégrité du format ZIP. */
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Noms en UTF-8. */
const UTF8 = 0x0800;
/** 1er janvier 1980, la première date du format : les vraies dates sont dans les données. */
const DATE = 0x21;

type Field = [value: number, size: 2 | 4];

function record(fields: Field[]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(fields.reduce((total, [, size]) => total + size, 0));
  const view = new DataView(bytes.buffer);
  let at = 0;
  for (const [value, size] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return bytes;
}

/**
 * Archive ZIP sans compression : des photos JPEG n'y gagneraient rien. Moins de 65 536 fichiers
 * et de 4 Go, bien au-delà de ce qu'un compte peut contenir.
 */
export async function zip(files: { name: string; data: Blob }[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;

  for (const { name, data } of files) {
    const path = new TextEncoder().encode(name);
    const shared: Field[] = [
      [20, 2],
      [UTF8, 2],
      [0, 2],
      [0, 2],
      [DATE, 2],
      [crc32(new Uint8Array(await data.arrayBuffer())), 4],
      [data.size, 4],
      [data.size, 4],
      [path.length, 2],
      [0, 2],
    ];
    const local = record([[0x04034b50, 4], ...shared]);
    const central = record([
      [0x02014b50, 4],
      [20, 2],
      ...shared,
      [0, 2],
      [0, 2],
      [0, 2],
      [0, 4],
      [offset, 4],
    ]);
    parts.push(local, path, data);
    directory.push(central, path);
    offset += local.length + path.length + data.size;
    directorySize += central.length + path.length;
  }

  const end = record([
    [0x06054b50, 4],
    [0, 2],
    [0, 2],
    [files.length, 2],
    [files.length, 2],
    [directorySize, 4],
    [offset, 4],
    [0, 2],
  ]);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}
