import { ControlPanel } from "@/scenes/gameplay/ui/control-panel.tsx";
import { createUI } from "gamekit-engine/core/ui";

export const gameplayUI = createUI({
  get() {
    return (
      <>
        <ControlPanel class="fixed -bottom-1 left-1/2 -translate-x-1/2" />
      </>
    );
  },
});
