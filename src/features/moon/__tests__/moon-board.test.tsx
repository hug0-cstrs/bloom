import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { formatLongFr } from "@/lib/dates";
import { moonOn } from "@/lib/moon";
import { MoonBoard } from "../moon-board";
import { moonMonth } from "../view";

const PARIS = "Europe/Paris";
const TODAY = "2026-12-29";

const dated = (date: string) => ({ date, ...moonOn(date, PARIS), label: formatLongFr(date) });

function show(month = "2026-12-01", asked: string | null = null) {
  const { days, previous, next } = moonMonth(month, TODAY, PARIS);
  return render(
    <MoonBoard
      tonight={dated(TODAY)}
      asked={asked}
      title="Cycle"
      days={days.map((day) => ({ ...day, label: formatLongFr(day.date) }))}
      previous={previous}
      next={next}
      coming={[
        {
          phase: "new",
          name: "Nouvelle lune",
          date: "2027-01-07",
          when: "dans 9 jours",
          href: "/grimoire/lune?jour=2027-01-07",
          label: "7 janvier",
        },
      ]}
    >
      <p>Rituel</p>
    </MoonBoard>,
  );
}

const title = () => screen.getByRole("heading", { level: 1 });

it("ouvre sur la lune de ce soir", () => {
  show();
  expect(title()).toHaveTextContent("Gibbeuse décroissante");
  expect(screen.getByText("Ce soir")).toBeVisible();
  const today = screen.getByRole("button", { name: /^mardi 29 décembre, / });
  expect(today).toHaveAttribute("aria-current", "date");
  expect(today).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("link", { name: "Revenir à ce soir" })).toBeNull();
});

it("un jour touché montre sa lune, puis on revient à ce soir", () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: "jeudi 24 décembre, Pleine lune" }));
  expect(title()).toHaveTextContent("Pleine lune");
  expect(screen.getByText(/En Cancer · éclairée à 100/)).toBeVisible();
  expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
  fireEvent.click(screen.getByRole("link", { name: "Revenir à ce soir" }));
  expect(title()).toHaveTextContent("Gibbeuse décroissante");
});

it("dans un autre mois, garde la lune de ce soir tant qu'aucun jour n'est choisi", () => {
  show("2027-01-01");
  expect(title()).toHaveTextContent("Gibbeuse décroissante");
  expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  expect(screen.getByRole("link", { name: "Revenir à ce soir" })).toBeVisible();
});

it("un rendez-vous s'ouvre sur son jour, même après un autre choix", () => {
  show("2027-01-01", "2027-01-07");
  expect(title()).toHaveTextContent("Nouvelle lune");
  fireEvent.click(screen.getByRole("button", { name: /^vendredi 1 janvier, / }));
  expect(title()).not.toHaveTextContent("Nouvelle lune");
  const meetings = screen.getByRole("list", { name: "Prochains rendez-vous" });
  fireEvent.click(within(meetings).getByRole("link", { name: "Nouvelle lune" }));
  expect(title()).toHaveTextContent("Nouvelle lune");
});
