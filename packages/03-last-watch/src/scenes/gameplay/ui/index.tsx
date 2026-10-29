import { ControlPanel } from "@/scenes/gameplay/ui/control-panel.tsx";
import { createUI, sharedState } from "gamekit-engine/core/ui";
import {
  $hull,
  $oxygen,
  $radiator,
  $reactor,
  $shield,
  $thrusters,
  ShipEvent,
} from "@/scenes/gameplay/systems/ship-manager.ts";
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
    [ShipEvent.SYSTEM_UPDATED]: ({ data }) => {
      if (data.__id === "hull") gameplayUIState.update((state) => (state.hull = data));
      if (data.__id === "reactor") gameplayUIState.update((state) => (state.reactor = data));
      if (data.__id === "thrusters") gameplayUIState.update((state) => (state.thrusters = data));
      if (data.__id === "radiator") gameplayUIState.update((state) => (state.radiator = data));
      if (data.__id === "shield") gameplayUIState.update((state) => (state.shield = data));
      if (data.__id === "oxygen") gameplayUIState.update((state) => (state.oxygen = data));
    },
  },
});

export const gameplayUIState = sharedState<{
  hull: ReturnType<typeof $hull>;
  reactor: ReturnType<typeof $reactor>;
  thrusters: ReturnType<typeof $thrusters>;
  radiator: ReturnType<typeof $radiator>;
  shield: ReturnType<typeof $shield>;
  oxygen: ReturnType<typeof $oxygen>;
}>("gameplay", () => ({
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
    strength: 0,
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
    productionRate: 0,
    maxLevel: 0,
    level: 0,
    minConsumptionRate: 0,
    consumptionRate: 0,
  },
}));
