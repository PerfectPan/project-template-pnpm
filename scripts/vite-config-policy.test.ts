import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { checkViteConfigPolicy, type ViteConfigEntryPolicy } from "@perfectpan/lint-config/vite-config-policy";
import { describe, expect, it } from "vite-plus/test";

const root = path.resolve(import.meta.dirname, "..");

function workspaceConfigs(): Record<string, ViteConfigEntryPolicy> {
  const packagesDir = path.join(root, "packages");
  const entries = readdirSync(packagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(packagesDir, entry.name, "package.json")))
    .map((entry) => `packages/${entry.name}/vite.config.ts`)
    .sort();

  entries.push("scripts/vite.config.ts");

  return Object.fromEntries(entries.map((entry) => [entry, { fmt: true, lint: true }]));
}

describe("workspace vite.config policy", () => {
  it("matches the shared @perfectpan/lint-config baseline", async () => {
    const configs = workspaceConfigs();
    const { configs: checked, problems } = await checkViteConfigPolicy({ root, configs });

    expect(problems).toStrictEqual([]);
    expect(checked).toStrictEqual(Object.keys(configs));
  });
});
