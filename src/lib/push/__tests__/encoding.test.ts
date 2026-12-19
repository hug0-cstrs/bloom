import { describe, expect, it } from "vitest";
import { urlBase64ToUint8Array } from "../encoding";

describe("urlBase64ToUint8Array", () => {
  it("décode une chaîne base64url sans padding", () => {
    expect(Array.from(urlBase64ToUint8Array("AQID_-8"))).toEqual([1, 2, 3, 255, 239]);
  });
});
