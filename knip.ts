import { knip } from "@perfectpan/lint-config/knip";
import type { KnipConfig } from "knip";

const config: KnipConfig = {
  ...knip,
  ignoreWorkspaces: ["scripts!"],
  workspaces: {
    ".": {},
    "packages/*": {},
    scripts: {}
  }
};

export default config;
