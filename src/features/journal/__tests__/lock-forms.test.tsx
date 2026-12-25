import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JournalLockForm, OpenJournal } from "../lock-forms";
import type { Passkeys } from "../passkeys";

const mocks = vi.hoisted(() => ({
  setJournalLock: vi.fn(),
  requestPasskey: vi.fn(),
  openWithPasskey: vi.fn(),
  addPasskey: vi.fn(),
  recallPasskey: vi.fn(),
  removePasskey: vi.fn(),
  canUsePasskey: vi.fn(),
  signWithPasskey: vi.fn(),
  createPasskey: vi.fn(),
  markOpen: vi.fn(),
}));
vi.mock("../lock-actions", () => ({ openJournal: vi.fn(), setJournalLock: mocks.setJournalLock }));
vi.mock("../passkey-actions", () => ({
  requestPasskey: mocks.requestPasskey,
  openWithPasskey: mocks.openWithPasskey,
  addPasskey: mocks.addPasskey,
  recallPasskey: mocks.recallPasskey,
  removePasskey: mocks.removePasskey,
}));
vi.mock("../passkey-client", () => ({
  canUsePasskey: mocks.canUsePasskey,
  signWithPasskey: mocks.signWithPasskey,
  createPasskey: mocks.createPasskey,
}));
vi.mock("../lock-store", () => ({ markOpen: mocks.markOpen }));

const OK = { ok: true, data: undefined };
const REQUEST = { challenge: "demande", rpId: "bloom.example", ids: ["cle"] };
const NOBODY: Passkeys = { device: "iphone", here: false, list: [] };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requestPasskey.mockResolvedValue({ ok: true, data: REQUEST });
  mocks.signWithPasskey.mockResolvedValue("signature");
  mocks.openWithPasskey.mockResolvedValue(OK);
  mocks.canUsePasskey.mockResolvedValue(true);
  mocks.setJournalLock.mockResolvedValue({ done: true, passkey: { challenge: "ajout" } });
  mocks.createPasskey.mockResolvedValue("cle");
  mocks.addPasskey.mockResolvedValue(OK);
  mocks.recallPasskey.mockResolvedValue(OK);
});
afterEach(() => void vi.restoreAllMocks());

describe("journal fermé", () => {
  const button = () => screen.getByRole("button", { name: "Ouvrir avec Face ID" });

  it("prépare la demande avant le toucher, puis ouvre", async () => {
    render(<OpenJournal email="a@exemple.fr" device="iphone" />);
    expect(mocks.requestPasskey).toHaveBeenCalledOnce();
    fireEvent.click(button());
    await waitFor(() => expect(mocks.markOpen).toHaveBeenCalledOnce());
    expect(mocks.requestPasskey).toHaveBeenCalledOnce();
    expect(mocks.signWithPasskey).toHaveBeenCalledWith(REQUEST);
    expect(mocks.openWithPasskey).toHaveBeenCalledWith("signature");
  });

  it("annulé, reste fermé et le dit ; le mot de passe reste proposé", async () => {
    mocks.signWithPasskey.mockRejectedValue(new DOMException("", "NotAllowedError"));
    render(<OpenJournal email="a@exemple.fr" device="iphone" />);
    fireEvent.click(button());
    expect(await screen.findByText(/^Ça n'a pas fonctionné/)).toBeInTheDocument();
    expect(mocks.openWithPasskey).not.toHaveBeenCalled();
    expect(mocks.markOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Écrire mon mot de passe" }));
    expect(screen.getByLabelText("Mot de passe")).toHaveFocus();
  });

  it("refusé par le serveur, redemande une demande neuve", async () => {
    mocks.openWithPasskey.mockResolvedValueOnce({ ok: false, error: "Non reconnu" });
    render(<OpenJournal email="a@exemple.fr" device="iphone" />);
    fireEvent.click(button());
    expect(await screen.findByText("Non reconnu")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Ouvrir avec Face ID" }));
    await waitFor(() => expect(mocks.markOpen).toHaveBeenCalledOnce());
    expect(mocks.requestPasskey).toHaveBeenCalledTimes(2);
  });

  it("sans clé sur cet appareil, demande directement le mot de passe", () => {
    render(<OpenJournal email="a@exemple.fr" device={null} />);
    expect(screen.getByLabelText("Mot de passe")).toBeInTheDocument();
    expect(mocks.requestPasskey).not.toHaveBeenCalled();
  });
});

describe("réglage du verrou", () => {
  function submit(name: string) {
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name }));
  }
  const sent = () => (mocks.setJournalLock.mock.lastCall![1] as FormData).get("lock");

  it("met le verrou, puis propose Face ID", async () => {
    render(<JournalLockForm enabled={false} email="a@exemple.fr" passkeys={NOBODY} />);
    submit("Mettre le verrou");
    fireEvent.click(await screen.findByRole("button", { name: "Ajouter Face ID" }));
    expect(await screen.findByText(/^C'est prêt/)).toBeInTheDocument();
    expect(sent()).toBe("on");
    expect(mocks.addPasskey).toHaveBeenCalledWith("cle");
  });

  it("n'en parle pas si l'appareil ne sait pas reconnaître la personne", async () => {
    mocks.canUsePasskey.mockResolvedValue(false);
    render(<JournalLockForm enabled={false} email="a@exemple.fr" passkeys={NOBODY} />);
    submit("Mettre le verrou");
    expect(await screen.findByText(/^Ton journal est fermé/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ajouter Face ID" })).toBeNull();
  });

  it("reconnaît un appareil déjà ajouté", async () => {
    mocks.createPasskey.mockRejectedValue(new DOMException("", "InvalidStateError"));
    render(<JournalLockForm enabled email="a@exemple.fr" passkeys={NOBODY} />);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter Face ID" }));
    submit("Continuer");
    fireEvent.click(await screen.findByRole("button", { name: "Ajouter Face ID" }));
    expect(await screen.findByText(/^C'est prêt/)).toBeInTheDocument();
    expect(sent()).toBe("add");
    expect(mocks.addPasskey).not.toHaveBeenCalled();
    expect(mocks.recallPasskey).toHaveBeenCalledOnce();
  });

  it("liste les appareils et permet d'en retirer un", async () => {
    mocks.removePasskey.mockResolvedValue(OK);
    const list = [{ id: "k1", device: "iphone" as const, addedOn: "25 décembre", here: true }];
    render(
      <JournalLockForm
        enabled
        email="a@exemple.fr"
        passkeys={{ device: "iphone", here: true, list }}
      />,
    );
    expect(screen.getByText("iPhone · cet appareil")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ajouter Face ID" })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Retirer : iPhone, ajouté le 25 décembre" }),
    );
    await waitFor(() => expect(mocks.removePasskey).toHaveBeenCalledWith({ id: "k1" }));
  });
});
