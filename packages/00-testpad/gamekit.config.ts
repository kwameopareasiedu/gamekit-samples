import { defineConfig } from "gamekit-engine/utils/helpers";

export default defineConfig({
  projectName: "Test Pad",
  packageManager: "yarn",
  development: { port: 4999 },
  build: { base: "" },
});
