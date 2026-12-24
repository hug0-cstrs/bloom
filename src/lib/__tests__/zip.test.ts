// @vitest-environment node
import { expect, it } from "vitest";
import { crc32, zip } from "../zip";

it("calcule la valeur de contrôle de référence du CRC-32", () => {
  expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
});

it("range chaque fichier là où l'index de l'archive le dit", async () => {
  const files = [
    { name: "données.json", data: new Blob(['{"a":1}']) },
    { name: "photos/1.jpg", data: new Blob([Uint8Array.of(0xff, 0xd8, 0)]) },
  ];
  const archive = await zip(files);
  expect(archive.type).toBe("application/zip");
  const bytes = Buffer.from(await archive.arrayBuffer());

  const end = bytes.length - 22;
  expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
  expect(bytes.readUInt16LE(end + 10)).toBe(2);
  let entry = bytes.readUInt32LE(end + 16);
  expect(entry + bytes.readUInt32LE(end + 12)).toBe(end);

  for (const { name, data } of files) {
    expect(bytes.readUInt32LE(entry)).toBe(0x02014b50);
    const nameLength = bytes.readUInt16LE(entry + 28);
    expect(bytes.toString("utf8", entry + 46, entry + 46 + nameLength)).toBe(name);
    const local = bytes.readUInt32LE(entry + 42);
    expect(bytes.readUInt32LE(local)).toBe(0x04034b50);
    const content = local + 30 + nameLength;
    expect(bytes.subarray(content, content + data.size)).toEqual(
      Buffer.from(await data.arrayBuffer()),
    );
    entry += 46 + nameLength;
  }
});
