import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  // Un geste gardé par un test ne doit pas partir pendant le suivant.
  if (typeof localStorage !== "undefined") localStorage.clear();
});
