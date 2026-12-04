import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";

import { describe, expect, it } from "vite-plus/test";

// Toolchain upgrade procedure: docs/development/release.md#bot-pull-requests.
const FOLLOWS_VITE_PLUS = ["vite"] as const;

interface VitePlusManifest {
  version?: string;
  dependencies?: Record<string, string>;
}

describe("toolchain versions", () => {
  it("keeps the catalog's vite alias and vite-plus version aligned with the installed vite-plus", () => {
    const root = realpathSync(execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim());
    const catalog = JSON.parse(
      execFileSync("pnpm", ["config", "get", "catalog", "--json"], { cwd: root, encoding: "utf8" })
    ) as Record<string, string>;
    const vitePlusManifest = createRequire(import.meta.url).resolve("vite-plus/package.json");
    const vitePlus = JSON.parse(readFileSync(vitePlusManifest, "utf8")) as VitePlusManifest;
    if (vitePlus.version !== catalog["vite-plus"]) {
      throw new Error(
        `Installed vite-plus ${vitePlus.version} does not match pnpm-workspace.yaml catalog vite-plus ` +
          `"${catalog["vite-plus"]}"; run pnpm install`
      );
    }

    const mismatches = FOLLOWS_VITE_PLUS.flatMap((name) => {
      const required = vitePlus.dependencies?.[name] ?? "(none)";
      const actual = catalog[name] ?? "(missing)";
      return actual === required
        ? []
        : [
            `pnpm-workspace.yaml catalog entry ${name} is "${actual}", but the installed vite-plus ${vitePlus.version} ` +
              `depends on "${required}"; set the catalog entry to "${required}" and run pnpm install`
          ];
    });
    expect(mismatches).toEqual([]);
  });
});
