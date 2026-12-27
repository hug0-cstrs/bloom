import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WithOutbox } from "@/features/offline/__tests__/with-outbox";
import { setMood } from "../actions";
import { MoodPicker } from "../mood-picker";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  upsert: vi.fn(),
  refresh: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: () => ({ upsert: mocks.upsert }),
  }),
}));

const DATE = "2026-12-20";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  mocks.upsert.mockResolvedValue({ error: null });
});

describe("setMood", () => {
  it("enregistre une seule humeur par jour", async () => {
    expect((await setMood({ date: DATE, mood: "orage" })).ok).toBe(true);
    expect(mocks.upsert).toHaveBeenCalledWith(
      { checkin_date: DATE, mood: "orage" },
      { onConflict: "user_id,checkin_date" },
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("refuse une humeur ou une date invalide, et une session absente", async () => {
    // @ts-expect-error valeur hors de la liste, comme dans une requête forgée
    expect((await setMood({ date: DATE, mood: "neige" })).ok).toBe(false);
    expect((await setMood({ date: "2026-02-30", mood: "pluie" })).ok).toBe(false);
    mocks.claims.mockResolvedValue({ data: null });
    expect((await setMood({ date: DATE, mood: "pluie" })).ok).toBe(false);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("n'écrit jamais l'humeur dans les logs", async () => {
    mocks.upsert.mockResolvedValue({
      error: { code: "XX000", message: "mood orage", details: "" },
    });
    expect((await setMood({ date: DATE, mood: "orage" })).ok).toBe(false);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("orage");
  });
});

describe("MoodPicker", () => {
  const question = "Comment te sens-tu ce soir ?";

  it("propose les six météos, aucune choisie au départ", () => {
    render(<MoodPicker date={DATE} mood={null} question={question} />, { wrapper: WithOutbox });
    expect(screen.getByRole("radiogroup", { name: "Météo intérieure" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio").map((radio) => radio.textContent)).toEqual([
      "Soleil",
      "Éclaircie",
      "Nuageux",
      "Pluie",
      "Orage",
      "Arc-en-ciel",
    ]);
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
    expect(screen.getByText(question)).toBeInTheDocument();
  });

  it("montre le choix avant la réponse du serveur, puis suit ses données", async () => {
    let answer: (value: { error: object | null }) => void = () => undefined;
    mocks.upsert.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(<MoodPicker date={DATE} mood="soleil" question={question} />, { wrapper: WithOutbox });

    fireEvent.click(screen.getByRole("radio", { name: "Pluie" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: "Pluie" })).toBeChecked());
    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledOnce());
    expect(mocks.toastError).not.toHaveBeenCalled();

    answer({ error: null });
    // Enregistrée : l'écran suit de nouveau les données du serveur.
    await waitFor(() => expect(screen.getByRole("radio", { name: "Soleil" })).toBeChecked());
    expect(mocks.toastError).not.toHaveBeenCalled();
  });
});
