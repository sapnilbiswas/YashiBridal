import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const rootDir = import.meta.dirname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@\/(.*)$/,
        replacement: `${path.resolve(rootDir, "client/src")}/$1`,
      },
      {
        find: "@repo/types",
        replacement: path.resolve(rootDir, "packages/types/src/index.ts"),
      },
      {
        find: "@repo/config/env",
        replacement: path.resolve(rootDir, "packages/config/src/env.ts"),
      },
      {
        find: "@repo/config",
        replacement: path.resolve(rootDir, "packages/config/src/index.ts"),
      },
      {
        find: "@repo/utils",
        replacement: path.resolve(rootDir, "packages/utils/src/index.ts"),
      },
      {
        find: "@repo/validators",
        replacement: path.resolve(rootDir, "packages/validators/src/index.ts"),
      },
      {
        find: "@repo/database",
        replacement: path.resolve(rootDir, "packages/database/src/index.ts"),
      },
      {
        find: "@repo/auth/client",
        replacement: path.resolve(rootDir, "packages/auth/src/client.ts"),
      },
      {
        find: "@repo/auth",
        replacement: path.resolve(rootDir, "packages/auth/src/index.ts"),
      },
      {
        find: "@repo/integrations/whatsapp",
        replacement: path.resolve(
          rootDir,
          "packages/integrations/src/whatsapp.ts"
        ),
      },
      {
        find: "@repo/integrations/cloudinary",
        replacement: path.resolve(
          rootDir,
          "packages/integrations/src/cloudinary.ts"
        ),
      },
      {
        find: "@repo/integrations/revalidation",
        replacement: path.resolve(
          rootDir,
          "packages/integrations/src/revalidation.ts"
        ),
      },
      {
        find: "@repo/integrations/elasticsearch",
        replacement: path.resolve(
          rootDir,
          "packages/integrations/src/elasticsearch.ts"
        ),
      },
      {
        find: "@repo/integrations/usage-apis",
        replacement: path.resolve(
          rootDir,
          "packages/integrations/src/usage-apis.ts"
        ),
      },
      {
        find: "@repo/integrations",
        replacement: path.resolve(rootDir, "packages/integrations/src/index.ts"),
      },
      {
        find: "@repo/services",
        replacement: path.resolve(rootDir, "packages/services/src/index.ts"),
      },
      {
        find: "@repo/campaign-worker",
        replacement: path.resolve(
          rootDir,
          "packages/campaign-worker/src/index.ts"
        ),
      },
    ],
  },
  test: {
    environment: "node",
    setupFiles: ["tests/unit/setup.ts"],
    include: [
      "tests/unit/**/*.test.ts",
      "tests/unit/**/*.test.tsx",
      "tests/integration/**/*.test.ts",
    ],
    fileParallelism: false,
    testTimeout: 30_000,
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ||
        "postgresql://sapnilbiswas@localhost:5432/yashibridal_test?sslmode=disable",
      WHATSAPP_SEND_MODE: "mock",
    },
  },
});
