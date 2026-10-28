import { ControlPanel } from "@/scenes/gameplay/ui/control-panel.tsx";
import { createUI, sharedState } from "gamekit-engine/core/ui";
import { ShipEvent, shipSystems } from "@/scenes/gameplay/systems/ship-manager.ts";
import { EffectsOverlay } from "@/scenes/gameplay/ui/effects-overlay.tsx";

export const gameplayUI = createUI({
  get() {
    return (
      <>
        <ControlPanel class="fixed -bottom-1 left-1/2 -translate-x-1/2" />
        <EffectsOverlay />
      </>
    );
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ data }) => {
      gameplayUIState.update((state) => (state.ship = data));
    },
  },
});

export const gameplayUIState = sharedState<{
  ship: Pick<
    ReturnType<typeof shipSystems>,
    "metrics" | "hull" | "reactor" | "thrusters" | "radiator" | "shield" | "oxygen"
  >;
}>("gameplay", () => ({
  ship: {
    metrics: {
      currentDistance: 0,
      targetDistance: 0,
    },
    hull: {
      integrity: 0,
    },
    reactor: {
      integrity: 0,
      integrityLossRate: 0,
      maxPower: 10,
      powerDemand: 0,
      outputPower: 0,
      maxHeatingRate: 0,
      heatingRate: 0,
      heatTolerance: 0,
      maxHeat: 0,
      heat: 0,
      efficiency: 0,
    },
    thrusters: {
      maxPower: 0,
      powerDemand: 0,
      currentPower: 0,
      maxVelocity: 0,
      velocity: 0,
    },
    radiator: {
      maxPower: 0,
      powerDemand: 0,
      currentPower: 0,
      maxCoolingRate: 0,
      coolingRate: 0,
      efficiency: 0,
      fault: false,
    },
    shield: {
      maxPower: 0,
      currentPower: 0,
      charging: false,
      currentStrength: 0,
      maxStrength: 0,
      maxChargeRate: 0,
      chargeRate: 0,
      dischargeRate: 0,
    },
    oxygen: {
      maxPower: 0,
      currentPower: 0,
      enabled: false,
      maxProductionRate: 0,
      currentProductionRate: 0,
      maxLevel: 0,
      currentLevel: 0,
      minConsumptionRate: 0,
      currentConsumptionRate: 0,
    },
  },
}));
