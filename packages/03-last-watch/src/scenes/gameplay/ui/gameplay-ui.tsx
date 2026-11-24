import { ControlPanel } from "@/scenes/gameplay/ui/control-panel.tsx";
import { createUI, updateUI } from "gamekit-engine/core/ui";
import {
  $hull,
  $oxygen,
  $radiator,
  $reactor,
  $shield,
  $thrusters,
  FailReason,
  ShipEvent,
  ShipHazard,
} from "@/scenes/gameplay/systems/ship-manager.ts";
import { EffectsOverlay } from "@/scenes/gameplay/ui/effects-overlay.tsx";
import { getEntityComponent } from "gamekit-engine/core/entity";
import { FailOverlay } from "@/scenes/gameplay/ui/fail-overlay.tsx";

export const gameplayUI = createUI({
  createState() {
    return null as never as {
      hull: ReturnType<typeof $hull>;
      reactor: ReturnType<typeof $reactor>;
      radiator: ReturnType<typeof $radiator>;
      thrusters: ReturnType<typeof $thrusters>;
      shield: ReturnType<typeof $shield>;
      oxygen: ReturnType<typeof $oxygen>;
      failReason: null | FailReason;
      hazard: ShipHazard;
    };
  },
  get() {
    return (
      <>
        <ControlPanel />
        <EffectsOverlay />
        <FailOverlay />
      </>
    );
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ data: ship, state }) => {
      const hull = getEntityComponent(ship, $hull)!;
      const reactor = getEntityComponent(ship, $reactor)!;
      const radiator = getEntityComponent(ship, $radiator)!;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const shield = getEntityComponent(ship, $shield)!;
      const oxygen = getEntityComponent(ship, $oxygen)!;

      updateUI(() => {
        state.hull = hull;
        state.reactor = reactor;
        state.radiator = radiator;
        state.thrusters = thrusters;
        state.shield = shield;
        state.oxygen = oxygen;
      });
    },
    [ShipEvent.MISSION_FAILED]: ({ data: failReason, state }) => {
      updateUI(() => (state.failReason = failReason));
    },
    [ShipEvent.ANNOUNCE_HAZARD]: ({ data, state }) => {
      updateUI(() => (state.hazard = data));
    },
  },
});
