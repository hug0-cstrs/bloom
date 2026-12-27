import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { MoodPicker } from "@/features/checkins/mood-picker";
import { HabitRow } from "@/features/habits/habit-row";
import { ShoppingList } from "@/features/shopping/shopping-list";
import { OLD_COPY } from "../outbox-provider";
import { WithOutbox } from "./with-outbox";

const mocks = vi.hoisted(() => ({
  setMood: vi.fn(),
  incrementHabit: vi.fn(),
  checkItem: vi.fn(),
  refresh: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  copy: { at: null as number | null },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock("@/features/checkins/actions", () => ({ setMood: mocks.setMood }));
vi.mock("@/features/habits/actions", () => ({ incrementHabit: mocks.incrementHabit }));
vi.mock("@/features/shopping/actions", () => ({
  checkItem: mocks.checkItem,
  addItems: vi.fn(),
  removeItems: vi.fn(),
}));
vi.mock("@/lib/offline-copy", () => ({
  get copiedAt() {
    return mocks.copy.at;
  },
}));

const DATE = "2026-12-27";
const WATER = {
  id: "eau",
  name: "Hydratation",
  icon: null,
  color: null,
  unit: "verres",
  target: 8,
  value: 7,
  isWater: true,
};
const TOMATOES = {
  id: "t",
  label: "Tomates",
  aisle: "fruits_legumes" as const,
  checkedAt: null,
  createdAt: "2026-12-26T08:00:00Z",
};

const setOnline = (value: boolean) =>
  act(async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
    window.dispatchEvent(new Event(value ? "online" : "offline"));
  });
const click = (element: HTMLElement) => act(async () => void fireEvent.click(element));
const water = () => screen.getByRole("button", { name: /^Hydratation \d/ });
const day = () => (
  <>
    <OfflineBanner />
    <MoodPicker date={DATE} mood={null} question="Comment vas-tu ?" />
    <HabitRow date={DATE} habits={[WATER]} />
    <ShoppingList items={[TOMATOES]} />
  </>
);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.copy.at = null;
  mocks.setMood.mockResolvedValue({ ok: true });
  mocks.checkItem.mockResolvedValue({ ok: true });
  mocks.incrementHabit.mockResolvedValue({ ok: true, data: { bloomed: true } });
});
afterEach(() => vi.restoreAllMocks());

it("note sans réseau, le dit, le retrouve en rouvrant, puis l'envoie", async () => {
  await setOnline(false);
  const { unmount } = render(day(), { wrapper: WithOutbox });
  await click(water());
  await click(screen.getByRole("radio", { name: "Pluie" }));
  await click(screen.getByRole("checkbox", { name: "Tomates" }));
  expect(screen.getByText("3 gestes gardés, envoyés au retour du réseau")).toBeInTheDocument();
  expect(mocks.setMood).not.toHaveBeenCalled();
  expect(mocks.toastError).not.toHaveBeenCalled();

  // L'app se ferme, puis se rouvre toujours sans réseau.
  unmount();
  render(day(), { wrapper: WithOutbox });
  expect(water()).toHaveTextContent("8/8");
  expect(screen.getByRole("radio", { name: "Pluie" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Tomates" })).toBeChecked();

  await setOnline(true);
  expect(mocks.incrementHabit).toHaveBeenCalledExactlyOnceWith({
    id: "eau",
    date: DATE,
    delta: 1,
    goal: true,
    tap: expect.any(String),
  });
  expect(mocks.setMood).toHaveBeenCalledExactlyOnceWith({ date: DATE, mood: "pluie" });
  expect(mocks.checkItem).toHaveBeenCalledExactlyOnceWith({ id: "t", checked: true });
  expect(screen.queryByText(/gestes? gardé/)).not.toBeInTheDocument();
});

it("prévient quand le réseau est là mais ne répond pas", async () => {
  mocks.setMood.mockRejectedValue(new TypeError("Failed to fetch"));
  await setOnline(true);
  render(day(), { wrapper: WithOutbox });
  await click(screen.getByRole("radio", { name: "Pluie" }));
  expect(screen.getByText("Connexion difficile")).toBeInTheDocument();
  expect(screen.getByText("1 geste gardé, envoyé au retour du réseau")).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Pluie" })).toBeChecked();
});

it("session finie : le geste reste, et l'app mène à la connexion", async () => {
  mocks.setMood.mockResolvedValue({ ok: false, error: "Reconnecte-toi.", retry: "session" });
  await setOnline(true);
  render(day(), { wrapper: WithOutbox });
  await click(screen.getByRole("radio", { name: "Pluie" }));
  expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith("Reconnecte-toi.");
  expect(mocks.refresh).toHaveBeenCalledOnce();
  expect(localStorage.getItem("bloom:gestures:user-1")).toContain("pluie");
});

it("la copie d'un autre jour se lit sans se noter, sauf les courses", async () => {
  mocks.copy.at = Date.now() - 86_400_000;
  await setOnline(false);
  render(day(), { wrapper: WithOutbox });
  await click(water());
  expect(mocks.toastError).toHaveBeenCalledExactlyOnceWith(OLD_COPY);
  expect(water()).toHaveTextContent("7/8");
  expect(screen.queryByRole("button", { name: "Annuler" })).not.toBeInTheDocument();
  await click(screen.getByRole("checkbox", { name: "Tomates" }));
  expect(screen.getByRole("checkbox", { name: "Tomates" })).toBeChecked();
});
