import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { fmt, lint } from "@perfectpan/lint-config/vite-plus";
import { resolveConfigFromFile } from "vite-plus";
import { describe, expect, it } from "vite-plus/test";

// Snapshot the shared config before resolving any workspace vite.config.* so a mutating config cannot hide its drift.
const baselineFmt = structuredClone(fmt);
const baselineLint = structuredClone(lint);

const repoRoot = path.resolve(import.meta.dirname, "..");
const configExtensions = ["ts", "mts", "cts", "js", "mjs", "cjs"] as const;
const standaloneToolConfig =
  /^(?:\.oxlintrc(?:\.jsonc?)?|oxlint\.config\.[cm]?[jt]s|\.oxfmtrc(?:\.jsonc?)?|oxfmt\.config\.[cm]?[jt]s)$/;

interface WorkspaceTarget {
  name: string;
  dir: string;
  expectedIgnorePatterns: string[];
}

function discoverWorkspaces(): WorkspaceTarget[] {
  const packagesDir = path.join(repoRoot, "packages");
  const packageTargets = readdirSync(packagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((entry) => existsSync(path.join(packagesDir, entry, "package.json")))
    .sort()
    .map((entry): WorkspaceTarget => ({
      name: `packages/${entry}`,
      dir: path.join(packagesDir, entry),
      expectedIgnorePatterns: ["dist/**"]
    }));

  const scriptsDir = path.join(repoRoot, "scripts");
  assert.ok(existsSync(path.join(scriptsDir, "package.json")), "scripts/package.json must exist");

  return [
    ...packageTargets,
    {
      name: "scripts",
      dir: scriptsDir,
      expectedIgnorePatterns: ["node_modules/**"]
    }
  ];
}

function findViteConfig(workspace: WorkspaceTarget): string {
  const matches = configExtensions
    .map((ext) => path.join(workspace.dir, `vite.config.${ext}`))
    .filter((candidate) => existsSync(candidate));

  assert.equal(
    matches.length,
    1,
    `${workspace.name} must have exactly one vite.config.{${configExtensions.join(",")}}, found: ${matches.join(", ") || "none"}`
  );
  const [configPath] = matches;
  assert.ok(configPath, `${workspace.name} vite config path missing`);
  return configPath;
}

describe("workspace vite.config policy", () => {
  const workspaces = discoverWorkspaces();

  it("discovers packages/* and scripts workspaces", () => {
    expect(workspaces.map((w) => w.name)).toContain("scripts");
    expect(workspaces.some((w) => w.name.startsWith("packages/"))).toBe(true);
  });

  it("forbids standalone oxlint/oxfmt configs and root vite.config.*", () => {
    const violations: string[] = [];
    for (const ext of configExtensions) {
      const rootConfig = path.join(repoRoot, `vite.config.${ext}`);
      if (existsSync(rootConfig)) {
        violations.push(`unexpected root config: vite.config.${ext}`);
      }
    }
    for (const dir of [repoRoot, ...workspaces.map((w) => w.dir)]) {
      for (const file of readdirSync(dir)) {
        if (standaloneToolConfig.test(file)) {
          violations.push(`unexpected standalone tool config: ${path.relative(repoRoot, path.join(dir, file))}`);
        }
      }
    }
    assert.deepStrictEqual(violations, []);
  });

  for (const workspace of workspaces) {
    it(`${workspace.name} uses unmodified shared fmt and lint config`, async () => {
      const configPath = findViteConfig(workspace);
      const resolved = await resolveConfigFromFile(configPath);
      assert.ok(resolved, `${workspace.name} vite.config failed to resolve`);
      assert.deepStrictEqual(resolved.fmt, baselineFmt);
      assert.deepStrictEqual(resolved.lint, {
        ...baselineLint,
        ignorePatterns: workspace.expectedIgnorePatterns
      });
    });
  }
});
