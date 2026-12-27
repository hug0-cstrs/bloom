import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";

/** Une fiche du grimoire dans les tests : sa description, et son texte brut à la place du rendu. */
const grimoirePages: Plugin = {
  name: "grimoire-pages",
  enforce: "pre",
  transform(source, id) {
    if (!id.endsWith(".mdx")) return;
    const end = source.indexOf("\n};\n") + 4;
    const body = JSON.stringify(source.slice(end));
    return { code: `${source.slice(0, end)}\nexport default () => ${body};`, map: null };
  },
};

export default defineConfig({
  plugins: [grimoirePages, react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Next.js neutralise ce paquet côté serveur ; Vitest doit faire de même.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
