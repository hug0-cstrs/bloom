import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { writeDraft } from "../drafts";
import { intentionId } from "../intention";
import { ClosedIntention, OpenIntention } from "../intention-field";
import { AWAY_MS } from "../lock-time";
import { toEntryText, withIntentions } from "../logic";
import { EntryIdSchema } from "../schemas";

const mocks = vi.hoisted(() => ({ saveEntry: vi.fn() }));
vi.mock("../actions", () => mocks);
vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));

const OWNER = "11111111-1111-4111-8111-111111111111";
const DATE = "2026-12-27";
const ID = intentionId(OWNER, DATE);
const PAGE = { owner: OWNER, id: ID, date: DATE };
const TITLE = "Mes intentions de la semaine";

const field = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const write = (value: string) => fireEvent.change(field(), { target: { value } });
/** L'envoi part tout de suite quand le réseau revient. */
const flush = () => act(async () => void window.dispatchEvent(new Event("online")));

function turn(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  return act(async () => void document.dispatchEvent(new Event("visibilitychange")));
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  mocks.saveEntry.mockResolvedValue({ ok: true });
});

describe("identifiant de la page", () => {
  it("est le même pour un compte et un jour, et accepté par le journal", () => {
    expect(intentionId(OWNER, DATE)).toBe(ID);
    expect(intentionId(OWNER, "2026-12-28")).not.toBe(ID);
    expect(intentionId(ID, DATE)).not.toBe(ID);
    expect(EntryIdSchema.safeParse({ id: ID }).success).toBe(true);
  });
});

it("le titre vient avec les premiers mots, sans remplacer celui de la page", () => {
  const blank = toEntryText("intention");
  const page = withIntentions(blank, "Marcher");
  expect(page).toMatchObject({ type: "intention", title: TITLE, content: "Marcher" });
  expect(withIntentions(page, "")).toEqual(blank);
  expect(withIntentions({ ...page, title: "Hiver" }, "Lire")).toMatchObject({ title: "Hiver" });
  expect(withIntentions({ ...page, title: "" }, "Lire")).toMatchObject({ title: "" });
});

describe("journal ouvert", () => {
  it("garde les intentions dans une page du journal", async () => {
    render(<OpenIntention {...PAGE} saved={toEntryText("intention")} exists={false} />);
    write("Marcher chaque matin");
    await flush();
    expect(mocks.saveEntry).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        ...PAGE,
        type: "intention",
        title: TITLE,
        content: "Marcher chaque matin",
      }),
    );
    expect(screen.getByText("Enregistré")).toBeInTheDocument();
  });

  it("complète la page sans perdre ce qui y a été ajouté", async () => {
    const saved = toEntryText("intention", {
      title: "Hiver",
      content: "Lire",
      keywords: ["calme"],
    });
    render(<OpenIntention {...PAGE} saved={saved} exists />);
    expect(field()).toHaveValue("Lire");
    write("Lire et dormir");
    await flush();
    expect(mocks.saveEntry).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Hiver", content: "Lire et dormir", keywords: ["calme"] }),
    );
  });
});

describe("journal fermé", () => {
  const link = () => screen.queryByRole("link", { name: "Ouvrir ma page" });

  it("ne laisse pas écrire par-dessus une page déjà gardée", () => {
    render(<ClosedIntention {...PAGE} exists />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(link()).toHaveAttribute("href", `/journal/${ID}`);
  });

  it("ne montre pas non plus un brouillon", () => {
    writeDraft(OWNER, {
      id: ID,
      date: DATE,
      text: toEntryText("intention", { content: "Secret" }),
    });
    render(<ClosedIntention {...PAGE} exists={false} />);
    expect(document.body).not.toHaveTextContent("Secret");
    expect(link()).toBeInTheDocument();
    expect(mocks.saveEntry).not.toHaveBeenCalled();
  });

  it("laisse écrire, puis referme après une longue absence", async () => {
    const now = vi.spyOn(Date, "now");
    const { rerender } = render(<ClosedIntention {...PAGE} exists={false} />);
    write("Marcher");
    await flush();
    // La page existe maintenant, mais l'écriture continue.
    rerender(<ClosedIntention {...PAGE} exists />);
    expect(field()).toHaveValue("Marcher");

    now.mockReturnValue(0);
    await turn("hidden");
    now.mockReturnValue(AWAY_MS - 1);
    await turn("visible");
    expect(field()).toHaveValue("Marcher");
    now.mockReturnValue(0);
    await turn("hidden");
    now.mockReturnValue(AWAY_MS);
    await turn("visible");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(link()).toBeInTheDocument();
    now.mockRestore();
  });
});
