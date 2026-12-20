import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeEvening, describeSky } from "../logic";
import { getForecast, searchCities } from "../open-meteo";
import { UpdateCitySchema } from "../schemas";

const { cacheLife, getJson } = vi.hoisted(() => ({
  cacheLife: vi.fn(),
  getJson: vi.fn<(url: URL, timeout: number) => Promise<unknown>>(),
}));
vi.mock("next/cache", () => ({ cacheLife }));
vi.mock("../get-json", () => ({ getJson }));

const log = vi.spyOn(console, "error");

beforeEach(() => {
  log.mockImplementation(() => undefined);
});
afterEach(() => {
  vi.clearAllMocks();
  getJson.mockReset();
});

describe("describeSky", () => {
  it.each([
    [7.7, 3, "8° · ciel couvert"],
    [-0.4, 71, "0° · neige"],
    [-3.2, 0, "-3° · ciel dégagé"],
    [12, 42, "12°"],
  ])("%d °C, code %d : %s", (temperature, code, expected) => {
    expect(describeSky({ temperature, code })).toBe(expected);
  });
});

describe("describeEvening", () => {
  const nine = Date.UTC(2026, 11, 20, 20) / 1000;
  const at = (cover: number | null, instant = new Date(nine * 1000)) =>
    describeEvening([{ time: nine, cover }], instant);

  it("résume la couverture nuageuse", () => {
    expect([0, 30, 31, 69, 70, 100].map((cover) => at(cover))).toEqual([
      "Ciel dégagé ce soir",
      "Ciel dégagé ce soir",
      "Éclaircies ce soir",
      "Éclaircies ce soir",
      "Ciel couvert ce soir",
      "Ciel couvert ce soir",
    ]);
  });

  it("couvre les fuseaux décalés d'une demi-heure", () => {
    expect(at(10, new Date((nine + 1800) * 1000))).toBe("Ciel dégagé ce soir");
  });

  it("se tait sans prévision pour cette heure", () => {
    expect(at(null)).toBeNull();
    expect(at(10, new Date((nine + 3600) * 1000))).toBeNull();
  });
});

describe("UpdateCitySchema", () => {
  it("arrondit la position et accepte l'effacement", () => {
    const city = { name: " Lyon ", latitude: 45.74906, longitude: 4.84789 };
    expect(UpdateCitySchema.parse({ city })).toEqual({
      city: { name: "Lyon", latitude: 45.7, longitude: 4.8 },
    });
    expect(UpdateCitySchema.parse({ city: null })).toEqual({ city: null });
  });

  it.each([
    { name: "", latitude: 0, longitude: 0 },
    { name: "x".repeat(81), latitude: 0, longitude: 0 },
    { name: "x", latitude: 91, longitude: 0 },
    { name: "x", latitude: 0, longitude: Number.NaN },
  ])("refuse %j", (city) => {
    expect(UpdateCitySchema.safeParse({ city }).success).toBe(false);
  });
});

describe("searchCities", () => {
  it("encode la recherche et n'en garde que l'utile", async () => {
    getJson.mockResolvedValue({
      results: [
        {
          id: 1,
          name: "Lyon",
          latitude: 45.74906,
          longitude: 4.84789,
          admin1: "Auvergne-Rhône-Alpes",
          country: "France",
          population: 520774,
        },
      ],
    });
    expect(await searchCities("Lyon&count=100")).toEqual([
      {
        id: 1,
        name: "Lyon",
        region: "Auvergne-Rhône-Alpes, France",
        latitude: 45.7,
        longitude: 4.8,
      },
    ]);
    const url = getJson.mock.calls[0]![0];
    expect(url.origin).toBe("https://geocoding-api.open-meteo.com");
    expect(url.searchParams.get("name")).toBe("Lyon&count=100");
    expect(url.searchParams.getAll("count")).toEqual(["6"]);
  });

  it("rend une liste vide sans résultat", async () => {
    getJson.mockResolvedValue({ generationtime_ms: 1 });
    expect(await searchCities("zzzz")).toEqual([]);
  });
});

describe("getForecast", () => {
  it("rend la prévision, gardée une demi-heure", async () => {
    getJson.mockResolvedValue({
      current: { temperature_2m: 7.7, weather_code: 3 },
      hourly: { time: [1, 2], cloud_cover: [40, null] },
    });
    expect(await getForecast(45.7, 4.8)).toEqual({
      temperature: 7.7,
      code: 3,
      clouds: [
        { time: 1, cover: 40 },
        { time: 2, cover: null },
      ],
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ revalidate: 1800 }),
    );
  });

  it.each([
    ["réponse inattendue", () => Promise.resolve({ current: {} })],
    ["service en panne", () => Promise.reject(new Error("Unexpected status 503"))],
    ["réseau coupé", () => Promise.reject(new Error("ETIMEDOUT"))],
  ])("%s : rien, sans position dans le journal", async (_, answer) => {
    getJson.mockImplementation(answer);
    expect(await getForecast(45.7, 4.8)).toBeNull();
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ revalidate: 60 }));
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/45\.7|4\.8|open-meteo\.com/);
  });
});
