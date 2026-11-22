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
} from "@/scenes/gameplay/systems/ship-manager.ts";
import { EffectsOverlay } from "@/scenes/gameplay/ui/effects-overlay.tsx";
import { getEntityComponent } from "gamekit-engine/core/entity";
import { HazardEvent } from "@/scenes/gameplay/systems/hazard-managers.ts";
import { FailOverlay } from "@/scenes/gameplay/ui/fail-overlay.tsx";
import { Hazard } from "@/scenes/gameplay/systems/types.ts";

export const gameplayUI = createUI({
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
    [ShipEvent.SYSTEMS_UPDATED]: ({ data: ship }) => {
      const hull = getEntityComponent(ship, $hull)!;
      const reactor = getEntityComponent(ship, $reactor)!;
      const radiator = getEntityComponent(ship, $radiator)!;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const shield = getEntityComponent(ship, $shield)!;
      const oxygen = getEntityComponent(ship, $oxygen)!;

      updateUI(() => {
        gameplayUIState.hull = hull;
        gameplayUIState.reactor = reactor;
        gameplayUIState.radiator = radiator;
        gameplayUIState.thrusters = thrusters;
        gameplayUIState.shield = shield;
        gameplayUIState.oxygen = oxygen;
      });
    },
    [ShipEvent.MISSION_FAILED]: ({ data: failReason }) => {
      updateUI(() => (gameplayUIState.failReason = failReason));
    },
    [HazardEvent.CURRENT_HAZARD]: ({ data }) => {
      updateUI(() => (gameplayUIState.hazard = data));
    },
  },
});

export const gameplayUIState: {
  hull: ReturnType<typeof $hull>;
  reactor: ReturnType<typeof $reactor>;
  radiator: ReturnType<typeof $radiator>;
  thrusters: ReturnType<typeof $thrusters>;
  shield: ReturnType<typeof $shield>;
  oxygen: ReturnType<typeof $oxygen>;
  failReason: FailReason | null;
  hazard: Hazard;
} = {
  hull: {
    strength: 0,
    maxStrength: 0,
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
    heatingRateMultiplier: 0,
  },
  radiator: {
    maxPower: 0,
    powerDemand: 0,
    currentPower: 0,
    maxCoolingRate: 0,
    coolingRate: 0,
    efficiency: 0,
    coolingRateMultiplier: 0,
  },
  thrusters: {
    maxPower: 0,
    powerDemand: 0,
    currentPower: 0,
    maxVelocity: 0,
    velocity: 0,
    maxDistanceToRelay: 0,
    distanceToRelay: 0,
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
    dischargeRateMultiplier: 0,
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
    maxConsumptionRate: 0,
    consumptionRate: 0,
  },
  failReason: null,
  hazard: Hazard.NONE,
};
