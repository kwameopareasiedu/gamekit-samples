import { createComponentFactory } from "gamekit-engine/core/component";
import { createEntity } from "gamekit-engine/core/entity";
import { $animatedSprite, $sprite, $transform } from "gamekit-engine/core/prefabs";
import { Hazard } from "@/scenes/gameplay/models/hazard.ts";

export enum FailReason {
  OXYGEN_DEPLETED = "OXYGEN_DEPLETED",
  HULL_DESTROYED = "HULL_DESTROYED",
}

export enum ShipEvent {
  SYSTEMS_UPDATED = "SYSTEMS_UPDATED",
  SET_RADIATOR_POWER_DEMAND = "SET_RADIATOR_POWER_DEMAND",
  TOGGLE_RADIATOR_FAULT = "TOGGLE_RADIATOR_FAULT",
  SET_THRUSTERS_POWER_DEMAND = "SET_THRUSTERS_POWER_DEMAND",
  TOGGLE_SHIELD_CHARGE = "TOGGLE_SHIELD_CHARGE",
  TOGGLE_OXYGEN_PRODUCTION = "TOGGLE_OXYGEN_PRODUCTION",
  APPLY_DAMAGE = "APPLY_DAMAGE",
  SET_REACTOR_HEATING_RATE_MULTIPLIER = "SET_REACTOR_HEATING_RATE_MULTIPLIER",
  SET_SHIELD_DISCHARGE_RATE_MULTIPLIER = "SET_SHIELD_DISCHARGE_RATE_MULTIPLIER",
  FAILED_MISSION = "FAILED_MISSION",
  MISSION_SUCCESS = "MISSION_SUCCESS",
  APPROACHING_RELAY = "APPROACHING_RELAY",
}

export enum ShipSystem {
  RADIATOR = "RADIATOR",
  THRUSTERS = "THRUSTERS",
  SHIELD = "SHIELD",
  OXYGEN = "OXYGEN",
}

export enum Difficulty {
  CADET = "CADET",
  STANDARD = "STANDARD",
  REDLINE = "REDLINE",
}

export interface ShipConfig {
  stats: { maxDistanceToRelay: number };
  hull: { maxStrength: number };
  reactor: { maxHeatingRate: number; heatTolerance: number; maxHeat: number };
  radiator: { maxCoolingRate: number };
  thrusters: { maxVelocity: number };
  shield: { initialStrength: number; maxStrength: number };
  oxygen: object;
  hazard: {
    weights: Record<Hazard, number>;
    crits: { hull: number; reactor: number };
  };
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, ShipConfig> = {
  [Difficulty.CADET]: {
    stats: { maxDistanceToRelay: 150 },
    hull: { maxStrength: 7000 },
    reactor: { maxHeatingRate: 500, heatTolerance: 3500, maxHeat: 10000 },
    radiator: { maxCoolingRate: 350 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 4000, maxStrength: 5000 },
    oxygen: {},
    hazard: {
      weights: {
        [Hazard.NONE]: 0.6,
        [Hazard.METEORITE_IMPACT]: 0.1,
        [Hazard.SOLAR_FLARE]: 0.08,
        [Hazard.RADIATOR_FAULT]: 0.12,
        [Hazard.DUST_CLOUD]: 0.1,
      },
      crits: { hull: 0.2, reactor: 0.15 },
    },
  },
  [Difficulty.STANDARD]: {
    stats: { maxDistanceToRelay: 150 },
    hull: { maxStrength: 7000 },
    reactor: { maxHeatingRate: 550, heatTolerance: 2500, maxHeat: 8000 },
    radiator: { maxCoolingRate: 300 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 3000, maxStrength: 5000 },
    oxygen: {},
    hazard: {
      weights: {
        [Hazard.NONE]: 0.2,
        [Hazard.METEORITE_IMPACT]: 0.2,
        [Hazard.SOLAR_FLARE]: 0.2,
        [Hazard.RADIATOR_FAULT]: 0.2,
        [Hazard.DUST_CLOUD]: 0.2,
      },
      crits: { hull: 0.5, reactor: 0.5 },
    },
  },
  [Difficulty.REDLINE]: {
    stats: { maxDistanceToRelay: 150 },
    hull: { maxStrength: 7000 },
    reactor: { maxHeatingRate: 700, heatTolerance: 2000, maxHeat: 8000 },
    radiator: { maxCoolingRate: 200 },
    thrusters: { maxVelocity: 1.1 },
    shield: { initialStrength: 2000, maxStrength: 5000 },
    oxygen: {},
    hazard: {
      weights: {
        [Hazard.NONE]: 0.048,
        [Hazard.METEORITE_IMPACT]: 0.238,
        [Hazard.SOLAR_FLARE]: 0.238,
        [Hazard.RADIATOR_FAULT]: 0.238,
        [Hazard.DUST_CLOUD]: 0.238,
      },
      crits: { hull: 1, reactor: 1 },
    },
  },
};


export const $stats = createComponentFactory({
  name: "stats",
  get: (args: { maxDistanceToRelay: number }) => ({
    /* Max distance to relay (*10^6) */
    maxDistanceToRelay: args.maxDistanceToRelay,
    /* Current distance to relay (*10^6) */
    distanceToRelay: args.maxDistanceToRelay,
    /* Distance completion at which hazards stop */
    finalStretchRatio: 0.925,
    /* Indicates that the ship is approaching relay (distanceToRelay / maxDistanceToRelay <= (1 - finalStretchRatio)) */
    approachingRelay: false,
  }),
});

export const $hull = createComponentFactory({
  name: "hull",
  get: (args: { maxStrength: number }) => ({
    /* Current hull strength */
    strength: args.maxStrength,
    /* Max hull strength */
    maxStrength: args.maxStrength,
  }),
});

export const $reactor = createComponentFactory({
  name: "reactor",
  get: (args: { maxHeatingRate: number; heatTolerance: number; maxHeat: number }) => ({
    /* Reactor integrity */
    integrity: 1,
    /* Rate of integrity loss when heat > maxHeat */
    integrityLossRate: 0.015,
    /* Max rated power output */
    maxPower: 10000,
    /* Combined power demand of active systems */
    powerDemand: 0,
    /* Current reactor output power (efficiency * outputPowerLimit) */
    outputPower: 0,
    /* Max rate of heat generation (when outputPower is at max) */
    maxHeatingRate: args.maxHeatingRate,
    /* Current heat generation rate (maxHeatingRate * operatingPower / maxPower) */
    heatingRate: 0,
    /* Multiplier for heating rate (affected by solar flare hazard) */
    heatingRateMultiplier: 1,
    /* Heat build up before efficiency starts to drop */
    heatTolerance: args.heatTolerance,
    /* Max heat build up before integrity starts to drop */
    maxHeat: args.maxHeat,
    /* Current heat build up (+= [heatingRate - radiator.coolingRate]) */
    heat: 0,
    /* Efficiency of reactor (max(minEfficiency, (1 - max(0, heat - heatTolerance) / maxHeat))) */
    efficiency: 0,
  }),
});

export const $radiator = createComponentFactory({
  name: "radiator",
  get: (args: { maxCoolingRate: number }) => ({
    /* Max power draw from reactor */
    maxPower: 3000,
    /* Power demand from reactor, set by player (<= maxPower) */
    powerDemand: 0,
    /* Current power supplied by reactor */
    currentPower: 0,
    /* Max rate of cooling */
    maxCoolingRate: args.maxCoolingRate,
    /* Rate of reactor heat dissipation ((fault ? 0.5 : 1) * (currentPower / maxPower) * maxCoolingRate) */
    coolingRate: 0,
    /* Indicates if the radiator is faulty (operating at half capacity) */
    faulty: false,
    /* Efficiency of radiator (coolingRate / maxCoolingRate) */
    efficiency: 0,
  }),
});

export const $thrusters = createComponentFactory({
  name: "thrusters",
  get: (args: { maxVelocity: number }) => ({
    /* Max power draw from reactor */
    maxPower: 1750,
    /* Power demand from reactor, set by player (<= maxPower) */
    powerDemand: 350,
    /* Current power supplied by reactor */
    currentPower: 0,
    /* Max velocity (*10^6) when currentPower is at max */
    maxVelocity: args.maxVelocity,
    /* Current velocity (currentPower / maxPower * maxVelocity) */
    velocity: 0.2 * args.maxVelocity,
  }),
});

export const $shield = createComponentFactory({
  name: "shield",
  get: (args: { initialStrength: number; maxStrength: number }) => ({
    /* Max power draw from reactor */
    maxPower: 3500,
    /* Current power supplied by reactor */
    currentPower: 0,
    /* Indicates whether shields are charging (set by player) */
    charging: false,
    /* Shield strength (Discharges over time when not charging) */
    strength: args.initialStrength,
    /* Max shield strength */
    maxStrength: args.maxStrength,
    /* Max charging rate if current power == required power */
    maxChargeRate: 75,
    /* Current charging rate (currentPower / maxPower * maxChargingRate) */
    chargeRate: 0,
    /* Rate of charge loss when disabled */
    dischargeRate: 12,
    /* Multiplier for discharge rate (affected by solar flare and dust cloud hazards) */
    dischargeRateMultiplier: 1,
  }),
});

export const $oxygen = createComponentFactory({
  name: "oxygen",
  get: () => ({
    /* Indicates if oxygen production is enabled (set by player) */
    enabled: false,
    /* Max power draw from reactor */
    maxPower: 2500,
    /* Current power supplied by reactor */
    currentPower: 0,
    /* Max rate of oxygen production if current power is same as required power */
    maxProductionRate: 24,
    /* Current rate of oxygen production (currentPower / requiredPower * maxProductionRate) */
    productionRate: 0,
    /* Max oxygen levels */
    maxLevel: 4000,
    /* Current oxygen levels */
    level: 4000,
    /* Minimum oxygen consumption rate (Normal if no hull breach) */
    minConsumptionRate: 9,
    /* Minimum oxygen consumption rate (Normal if hull breach) */
    maxConsumptionRate: 25,
    /* Oxygen discharge rate (minConsumptionRate + Math.max(0, 2 * (1 - hull.integrity) * minConsumptionRate)) */
    consumptionRate: 0,
  }),
});

export const $hazards = createComponentFactory({
  name: "hazards",
  get: (args: ShipConfig["hazard"]) => args,
});

export function createShip(config: {
  stats: Omit<Parameters<typeof $stats>[0], "hmr">;
  hull: Omit<Parameters<typeof $hull>[0], "hmr">;
  reactor: Omit<Parameters<typeof $reactor>[0], "hmr">;
  radiator: Omit<Parameters<typeof $radiator>[0], "hmr">;
  thrusters: Omit<Parameters<typeof $thrusters>[0], "hmr">;
  shield: Omit<Parameters<typeof $shield>[0], "hmr">;
  oxygen: Omit<Parameters<typeof $oxygen>[0], "hmr">;
  hazard: ShipConfig["hazard"];
}) {
  return createEntity("ship", [
    $transform({ pos: [0, -20], scale: [0.5, 0.5], hmr: true }),
    $sprite({ src: "images/ship.png", size: [933, 302], layer: 2 }),
    $sprite({ src: "images/reactor.png", size: [303, 275], offset: [-150, 7], layer: 3 }),
    $sprite({ id: "glow", src: "images/reactor-glow.png", size: [303, 275], offset: [-150, 7], layer: 3, opacity: 0 }),
    $sprite({ id: "shield", src: "images/shield.png", size: [1100, 419], layer: 1, opacity: 1 }),
    $sprite({ id: "eng-c", src: "images/thrust.png", size: [177, 148], offset: [-220, 0], layer: 1, opacity: 0.3 }),
    $sprite({ id: "eng-l", src: "images/thrust.png", size: [130, 109], offset: [-210, 38], layer: 1, opacity: 0.3 }),
    $sprite({ id: "eng-r", src: "images/thrust.png", size: [130, 109], offset: [-210, -38], layer: 1, opacity: 0.3 }),
    $animatedSprite({
      id: "sparks",
      src: "images/radiator-sparks.png",
      durationMs: 500,
      cell: [64, 64],
      size: [72, 72],
      offset: [-92, 15],
      loop: true,
      layer: 3,
      opacity: 0,
    }),
    $stats(config.stats),
    $hull(config.hull),
    $reactor(config.reactor),
    $radiator(config.radiator),
    $thrusters(config.thrusters),
    $shield(config.shield),
    $oxygen(config.oxygen),
    $hazards(config.hazard),
  ]);
}
