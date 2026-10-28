import { createUI, sharedState } from "gamekit-engine/core/ui";
import { DiagnosticsPanel } from "@/scenes/intro/ui/diagnostics-panel.tsx";

export const introUI = createUI({
  get() {
    return <DiagnosticsPanel />;
  },
});

export enum Progression {
  NONE = "NONE",
  OVERVIEW = "OVERVIEW",
  CREW = "CREW",
  NAVIGATION = "NAVIGATION",
  SYSTEMS = "SYSTEMS",
  AUTHORIZE = "AUTHORIZE",
  AI_OFFLINE = "AI_OFFLINE",
}

export const introUIState = sharedState("intro-scene", () => ({
  progression: Progression.NONE,
}));
