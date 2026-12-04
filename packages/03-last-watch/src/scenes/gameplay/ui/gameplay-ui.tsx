import { ControlPanel } from "@/scenes/gameplay/ui/control-panel.tsx";
import { createUI, updateUI } from "gamekit-engine/core/ui";
import { EffectsOverlay } from "@/scenes/gameplay/ui/effects-overlay.tsx";
import { getEntityComponent } from "gamekit-engine/core/entity";
import { FailOverlay } from "@/scenes/gameplay/ui/fail-overlay.tsx";
import {
  $hull,
  $oxygen,
  $radiator,
  $reactor,
  $shield,
  $stats,
  $thrusters,
  FailReason,
  ShipEvent,
} from "@/scenes/gameplay/models/ship.ts";
import { Hazard, HazardEvent } from "@/scenes/gameplay/models/hazard.ts";
import { SuccessOverlay } from "@/scenes/gameplay/ui/success-overlay.tsx";
import { PauseOverlay } from "@/scenes/gameplay/ui/pause-overlay.tsx";

export const gameplayUI = createUI({
  createState() {
    return null as never as {
      stats: ReturnType<typeof $stats>;
      hull: ReturnType<typeof $hull>;
      reactor: ReturnType<typeof $reactor>;
      radiator: ReturnType<typeof $radiator>;
      thrusters: ReturnType<typeof $thrusters>;
      shield: ReturnType<typeof $shield>;
      oxygen: ReturnType<typeof $oxygen>;
      failReason: null | FailReason;
      missionSuccess: boolean;
      hazard: Hazard;
    };
  },
  get() {
    return (
      <>
        <ControlPanel />
        <EffectsOverlay />
        <FailOverlay />
        <SuccessOverlay />
        <PauseOverlay />
      </>
    );
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ data: ship, state }) => {
      const stats = getEntityComponent(ship, $stats)!;
      const hull = getEntityComponent(ship, $hull)!;
      const reactor = getEntityComponent(ship, $reactor)!;
      const radiator = getEntityComponent(ship, $radiator)!;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const shield = getEntityComponent(ship, $shield)!;
      const oxygen = getEntityComponent(ship, $oxygen)!;

      updateUI(() => {
        state.stats = stats;
        state.hull = hull;
        state.reactor = reactor;
        state.radiator = radiator;
        state.thrusters = thrusters;
        state.shield = shield;
        state.oxygen = oxygen;
      });
    },
    [ShipEvent.FAILED_MISSION]: ({ data: failReason, state }) => {
      updateUI(() => (state.failReason = failReason));
    },
    [ShipEvent.MISSION_SUCCESS]: ({ state }) => {
      updateUI(() => (state.missionSuccess = true));
    },
    [HazardEvent.SELECT_HAZARD]: ({ data, state }) => {
      updateUI(() => (state.hazard = data));
    },
  },
});
