import { createComponentFactory } from "gamekit-engine/core/component";
import { $transform } from "gamekit-engine/core/prefabs";

export enum Hazard {
  METEORITE_IMPACT = "METEORITE_IMPACT",
  SOLAR_FLARE = "SOLAR_FLARE",
  RADIATOR_FAULT = "RADIATOR_FAULT",
  DUST_CLOUD = "DUST_CLOUD",
  NONE = "NONE",
}

export enum HazardEvent {
  SELECT_HAZARD = "SELECT_HAZARD",
  DISABLE_HAZARDS = "DISABLE_HAZARDS"
}

export const $meteorite = createComponentFactory({
  name: "meteorite",
  get: (args: { target: [number, number]; dir: [number, number]; speed: number; damage: number; lifetime: number }) =>
    args,
  deps: [$transform],
});

export const $solarFlare = createComponentFactory({
  name: "solar-flare",
  get: (args: { reactorHeatMultiplier: number; shieldDischargeMultiplier: number; lifetime: number }) => args,
});

export const $radiatorFault = createComponentFactory({
  name: "radiator-fault",
  get: () => ({}),
});

export const $dustCloud = createComponentFactory({
  name: "dust-cloud",
  get: (args: { damage: number }) => args,
});
