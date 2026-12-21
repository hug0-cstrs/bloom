import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INSTALL_SNOOZE_MS,
  installFlavor,
  installGuideAllowed,
  installSnoozed,
  STORAGE,
} from "../device";

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  installed: true,
  state: "available" as string,
  activation: "enabled" as string,
  listStarterReminders: vi.fn(),
  createStarterReminders: vi.fn(),
  sendTestNotification: vi.fn(),
}));

vi.mock("@/features/reminders/actions", () => ({
  listStarterReminders: mocks.listStarterReminders,
  createStarterReminders: mocks.createStarterReminders,
}));
vi.mock("@/lib/push/client", () => ({
  isInstalledApp: () => mocks.installed,
  getPushSupport: () => "supported",
  getPushState: async () => mocks.state,
  enablePushNotifications: async () => {
    mocks.order.push("permission");
    return mocks.activation;
  },
  sendTestNotification: mocks.sendTestNotification,
}));

const { RemindersIntro } = await import("../reminders-intro");
const { RemindersCard } = await import("../reminders-card");

const SAFARI_18 =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
// Safari 26 fige la version d'iOS à 18_6 : seul `Version/26` la trahit.
const SAFARI_26 =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const CHROME_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0 Mobile/15E148 Safari/604.1";

describe("guide d'installation", () => {
  it("reconnaît Safari 26 malgré la version d'iOS figée", () => {
    expect(installFlavor(SAFARI_26)).toBe("safari-26");
    expect(installFlavor(SAFARI_18)).toBe("safari");
    expect(installFlavor(CHROME_IOS)).toBe("other");
  });

  it("laisse aboutir les liens reçus par e-mail", () => {
    expect(installGuideAllowed("/connexion")).toBe(true);
    expect(installGuideAllowed("/inscription")).toBe(true);
    expect(installGuideAllowed("/")).toBe(true);
    expect(installGuideAllowed("/mot-de-passe/nouveau")).toBe(false);
    expect(installGuideAllowed("/inscription/confirmation")).toBe(false);
    expect(installGuideAllowed("/confidentialite")).toBe(false);
  });

  it("revient 3 jours après « Passer »", () => {
    const now = 1_800_000_000_000;
    expect(installSnoozed(null, now)).toBe(false);
    expect(installSnoozed(String(now - 1000), now)).toBe(true);
    expect(installSnoozed(String(now - INSTALL_SNOOZE_MS), now)).toBe(false);
    expect(installSnoozed("n'importe quoi", now)).toBe(false);
  });
});

describe("Rappels doux", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.order.length = 0;
    mocks.installed = true;
    mocks.state = "available";
    mocks.activation = "enabled";
    mocks.listStarterReminders.mockReset().mockImplementation(async () => {
      mocks.order.push("list");
      return {
        ok: true,
        data: [
          { key: "morning", name: "Matin doux", detail: "7 h 30 · Chaque jour" },
          { key: "water", name: "Eau", detail: "Toutes les 2 h · 8 verres" },
        ],
      };
    });
    mocks.createStarterReminders.mockReset().mockImplementation(async () => {
      mocks.order.push("create");
      return { ok: true, data: [] };
    });
    mocks.sendTestNotification.mockReset().mockResolvedValue(true);
  });
  afterEach(() => localStorage.clear());

  it("s'ouvre seul à la première ouverture de l'app installée, puis plus jamais", async () => {
    const { unmount } = render(<RemindersIntro />);
    expect(await screen.findByRole("dialog", { name: /rappelle tes rituels/ })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Plus tard" })[0]!);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(localStorage.getItem(STORAGE.remindersIntroSeen)).toBe("1");
    unmount();

    render(<RemindersIntro />);
    await act(async () => undefined);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ne s'ouvre pas dans un onglet du navigateur", async () => {
    mocks.installed = false;
    render(<RemindersIntro />);
    await act(async () => undefined);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("demande la permission avant tout, puis crée les rappels gardés", async () => {
    render(<RemindersIntro />);
    const water = await screen.findByRole("switch", { name: "Eau" });
    fireEvent.click(water);
    mocks.order.length = 0;
    fireEvent.click(screen.getByRole("button", { name: /Activer mes rappels/ }));

    expect(await screen.findByText("C'est prêt")).toBeTruthy();
    expect(mocks.order).toEqual(["permission", "create"]);
    expect(mocks.createStarterReminders).toHaveBeenCalledWith({ keys: ["morning"] });

    fireEvent.click(screen.getByRole("button", { name: "Envoyer un essai" }));
    expect(await screen.findByText(/Essai envoyé/)).toBeTruthy();
  });

  it("explique avec douceur un refus, sans rien créer", async () => {
    mocks.activation = "denied";
    render(<RemindersIntro />);
    fireEvent.click(await screen.findByRole("button", { name: /Activer mes rappels/ }));
    expect(await screen.findByText("Pas de souci")).toBeTruthy();
    expect(screen.getByText(/Réglages › Notifications › Bloom/)).toBeTruthy();
    expect(mocks.createStarterReminders).not.toHaveBeenCalled();
  });

  it("garde l'écran ouvert et le dit quand l'activation échoue", async () => {
    mocks.activation = "failed";
    render(<RemindersIntro />);
    fireEvent.click(await screen.findByRole("button", { name: /Activer mes rappels/ }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/n'ont pas pu s'activer/);
    expect(screen.getByRole("button", { name: /Activer mes rappels/ })).toBeTruthy();
  });
});

describe("carte d'Aujourd'hui", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.installed = true;
    mocks.state = "available";
  });

  it("ramène à « Rappels doux » et se ferme pour de bon", async () => {
    localStorage.setItem(STORAGE.remindersIntroSeen, "1");
    render(
      <>
        <RemindersCard />
        <RemindersIntro />
      </>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Choisir mes rappels" }));
    expect(await screen.findByRole("dialog", { name: /rappelle tes rituels/ })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Plus tard" })[0]!);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Masquer ce conseil" }));
    await waitFor(() => expect(screen.queryByText("Active tes rappels doux")).toBeNull());
    expect(localStorage.getItem(STORAGE.remindersCardDismissed)).toBe("1");
  });

  it("indique les Réglages quand les notifications sont refusées", async () => {
    mocks.state = "denied";
    render(<RemindersCard />);
    expect(await screen.findByText("Tes rappels sont en pause")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Choisir mes rappels" })).toBeNull();
  });

  it("se tait quand les rappels sont actifs", async () => {
    mocks.state = "enabled";
    render(<RemindersCard />);
    await act(async () => undefined);
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
