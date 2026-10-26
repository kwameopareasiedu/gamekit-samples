import { ControlPanel } from "@/scenes/gameplay/ui/control-panel.tsx";
import { createUI } from "gamekit-engine/core/ui";
import { ShipEvent } from "@/scenes/gameplay/systems/ship-manager.ts";
import { uiState } from "@/scenes/gameplay/ui/ui-state.ts";

export const gameplayUI = createUI({
  get() {
    return (
      <>
        <ControlPanel class="fixed -bottom-1 left-1/2 -translate-x-1/2" />
      </>
    );
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ data }) => {
      uiState.update((state) => (state.ship = data));
    },
  },
});
