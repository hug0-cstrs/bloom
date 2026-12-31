import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BirthDateSheet } from "../birth-date-sheet";

const { updateBirthDate } = vi.hoisted(() => ({ updateBirthDate: vi.fn() }));
vi.mock("../actions", () => ({ updateBirthDate }));

async function open(birthDate: string | null) {
  render(
    <BirthDateSheet birthDate={birthDate} today="2026-12-31" triggerClassName="">
      Date de naissance
    </BirthDateSheet>,
  );
  fireEvent.click(screen.getByRole("button"));
  return screen.findByLabelText("Date de naissance");
}

describe("BirthDateSheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateBirthDate.mockResolvedValue({ ok: true, data: undefined });
  });

  it("enregistre la date choisie, puis se ferme", async () => {
    const field = await open(null);
    expect(screen.queryByRole("button", { name: "Effacer ma date" })).toBeNull();
    fireEvent.change(field, { target: { value: "1995-08-10" } });
    fireEvent.submit(field.closest("form")!);
    await waitFor(() =>
      expect(updateBirthDate).toHaveBeenCalledExactlyOnceWith({ birthDate: "1995-08-10" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("n'envoie pas une date vide, et dit pourquoi", async () => {
    const field = await open(null);
    fireEvent.submit(field.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("entre 1900 et aujourd'hui");
    expect(field).toBeInvalid();
    expect(updateBirthDate).not.toHaveBeenCalled();
  });

  it("efface la date", async () => {
    await open("1995-08-10");
    fireEvent.click(screen.getByRole("button", { name: "Effacer ma date" }));
    await waitFor(() =>
      expect(updateBirthDate).toHaveBeenCalledExactlyOnceWith({ birthDate: null }),
    );
  });

  it("reste ouverte sans connexion", async () => {
    updateBirthDate.mockRejectedValue(new Error("offline"));
    await open("1995-08-10");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Pas de connexion");
  });
});
