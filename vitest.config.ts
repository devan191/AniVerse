import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": path("./src"), "server-only": path("./tests/unit/empty.ts") } },
  // Opening a database in memory loads the whole catalogue, which takes a while on a busy machine.
  test: { include: ["tests/unit/**/*.test.ts"], hookTimeout: 60_000 },
});
