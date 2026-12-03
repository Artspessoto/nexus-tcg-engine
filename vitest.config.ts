import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["**/*.{test,spec}.ts"],
    exclude: ["node_modules", "dist"],
    coverage: {
      provider: "v8",
      include: [
        "src/domain/**/*.ts",
        "src/events/**/*.ts",
        "src/managers/ai/analyzers/**/*.ts",
        "src/managers/ai/scorers/*.ts",
        "src/managers/combat/**/*.ts",
        "src/managers/deck/**/*.ts",
        "src/managers/effect/**/*.ts",
        "src/managers/field/**/*.ts",
        "src/managers/hand/**/*.ts",
        "src/managers/input/**/*.ts",
        "src/managers/language/**/*.ts",
        "src/managers/log/**/*.ts",
        "src/utils/**/*.ts",
      ],
      exclude: [
        "src/test/**",
        "**/*.{test,spec}.ts",
        "**/I[A-Z]*.ts",
        "src/events/TutorialEvents.ts",
        "src/utils/DeckGenerator.ts",
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
      },
    },
  },
});
