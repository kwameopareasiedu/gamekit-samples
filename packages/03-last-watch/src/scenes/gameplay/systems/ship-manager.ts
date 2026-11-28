import { createComponentFactory } from "gamekit-engine/core/component";
import { createEntity, getEntityComponent } from "gamekit-engine/core/entity";
import { emitEvent } from "gamekit-engine/core/scene";
import { createSystem } from "gamekit-engine/core/system";
import { $animatedSprite, $sprite, $transform } from "gamekit-engine/core/prefabs";
import { getTimeDelta } from "gamekit-engine/utils/helpers";
import { clamp, lerp } from "gamekit-engine/utils/math";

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
  MISSION_FAILED = "MISSION_FAILED",
  ANNOUNCE_HAZARD = "ANNOUNCE_HAZARD",
}

export enum ShipSystem {
  RADIATOR = "RADIATOR",
  THRUSTERS = "THRUSTERS",
  SHIELD = "SHIELD",
  OXYGEN = "OXYGEN",
}

export enum ShipHazard {
  METEORITE_IMPACT = "METEORITE_IMPACT",
  SOLAR_FLARE = "SOLAR_FLARE",
  RADIATOR_FAULT = "RADIATOR_FAULT",
  DUST_CLOUD = "DUST_CLOUD",
  NONE = "NONE",
}

interface ShipConfig {
  hull: { maxStrength: number };
  reactor: { maxHeatingRate: number; heatTolerance: number; maxHeat: number };
  radiator: { maxCoolingRate: number };
  thrusters: { maxVelocity: number };
  shield: { initialStrength: number; maxStrength: number };
  oxygen: object;
  hazard: {
    weights: Record<ShipHazard, number>;
    crits: { hull: number; reactor: number };
  };
}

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
    /* Max distance to relay (*10^6) */
    maxDistanceToRelay: 150,
    /* Current distance to relay (*10^6) */
    distanceToRelay: 150,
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

export const shipConfigs: Record<string, ShipConfig> = {
  cadet: {
    hull: { maxStrength: 7000 },
    reactor: { maxHeatingRate: 500, heatTolerance: 3500, maxHeat: 10000 },
    radiator: { maxCoolingRate: 350 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 4000, maxStrength: 5000 },
    oxygen: {},
    hazard: {
      weights: {
        [ShipHazard.NONE]: 0.6,
        [ShipHazard.METEORITE_IMPACT]: 0.1,
        [ShipHazard.SOLAR_FLARE]: 0.08,
        [ShipHazard.RADIATOR_FAULT]: 0.12,
        [ShipHazard.DUST_CLOUD]: 0.1,
      },
      crits: { hull: 0.2, reactor: 0.15 },
    },
  },
  standard: {
    hull: { maxStrength: 7000 },
    reactor: { maxHeatingRate: 550, heatTolerance: 2500, maxHeat: 8000 },
    radiator: { maxCoolingRate: 300 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 3000, maxStrength: 5000 },
    oxygen: {},
    hazard: {
      weights: {
        [ShipHazard.NONE]: 0.2,
        [ShipHazard.METEORITE_IMPACT]: 0.2,
        [ShipHazard.SOLAR_FLARE]: 0.2,
        [ShipHazard.RADIATOR_FAULT]: 0.2,
        [ShipHazard.DUST_CLOUD]: 0.2,
      },
      crits: { hull: 0.5, reactor: 0.5 },
    },
  },
  redline: {
    hull: { maxStrength: 7000 },
    reactor: { maxHeatingRate: 700, heatTolerance: 2000, maxHeat: 8000 },
    radiator: { maxCoolingRate: 200 },
    thrusters: { maxVelocity: 1.1 },
    shield: { initialStrength: 2000, maxStrength: 5000 },
    oxygen: {},
    hazard: {
      weights: {
        [ShipHazard.NONE]: 0.048,
        [ShipHazard.METEORITE_IMPACT]: 0.238,
        [ShipHazard.SOLAR_FLARE]: 0.238,
        [ShipHazard.RADIATOR_FAULT]: 0.238,
        [ShipHazard.DUST_CLOUD]: 0.238,
      },
      crits: { hull: 1, reactor: 1 },
    },
  },
} as const;

export function createShip(config: {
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
    $hull(config.hull),
    $reactor(config.reactor),
    $radiator(config.radiator),
    $thrusters(config.thrusters),
    $shield(config.shield),
    $oxygen(config.oxygen),
    $hazards(config.hazard),
  ]);
}

export const shipManager = createSystem({
  name: "ship-manager",
  deps: [$hull, $reactor, $thrusters, $radiator, $shield, $oxygen],
  createState() {
    return {
      powerOrder: [ShipSystem.RADIATOR, ShipSystem.THRUSTERS, ShipSystem.SHIELD, ShipSystem.OXYGEN],
      alive: true,
    };
  },
  start({ entities }) {
    for (const ship of entities) {
      emitEvent(ShipEvent.SYSTEMS_UPDATED, ship);
    }
  },
  update({ entities, state }) {
    if (!state.alive) return;

    const dt = getTimeDelta();
    const { powerOrder } = state;

    for (const ship of entities) {
      const hull = getEntityComponent(ship, $hull)!;
      const reactor = getEntityComponent(ship, $reactor)!;
      const radiator = getEntityComponent(ship, $radiator)!;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const shield = getEntityComponent(ship, $shield)!;
      const oxygen = getEntityComponent(ship, $oxygen)!;
      const reactorGlowSprite = getEntityComponent(ship, $sprite, "glow")!;
      const shieldSprite = getEntityComponent(ship, $sprite, "shield")!;
      const engineCSprite = getEntityComponent(ship, $sprite, "eng-c")!;
      const engineLSprite = getEntityComponent(ship, $sprite, "eng-l")!;
      const engineRSprite = getEntityComponent(ship, $sprite, "eng-r")!;

      reactor.powerDemand =
        thrusters.powerDemand +
        radiator.powerDemand +
        (oxygen.enabled ? oxygen.maxPower : 0) +
        (shield.charging ? shield.maxPower : 0);
      const maxOutputPower = reactor.maxPower * reactor.integrity * reactor.efficiency;
      const outputPower = Math.min(reactor.powerDemand, maxOutputPower);
      reactor.outputPower = lerp(reactor.outputPower, outputPower, dt);
      reactor.heatingRate =
        (reactor.outputPower / reactor.maxPower) * reactor.maxHeatingRate * reactor.heatingRateMultiplier;

      const effectiveHeatingRate = reactor.heatingRate - radiator.coolingRate;
      reactor.heat = clamp(reactor.heat + effectiveHeatingRate * dt, 0, reactor.maxHeat);

      const excessHeat = Math.max(0, reactor.heat - reactor.heatTolerance);
      reactor.efficiency = Math.max(0, 1 - excessHeat / reactor.maxHeat);

      if (reactor.heat >= reactor.maxHeat && reactor.integrity > 0) {
        reactor.integrity = Math.max(0, reactor.integrity - reactor.integrityLossRate * dt);
      }

      reactorGlowSprite.opacity = Math.min(1, reactor.heat / reactor.maxHeat);

      // Distribute reactor power among systems
      let availablePower = reactor.outputPower;

      for (const sys of powerOrder) {
        let systemOperatingPower = 0;

        if (sys === ShipSystem.RADIATOR) {
          radiator.powerDemand = Math.min(radiator.powerDemand, radiator.maxPower);

          const currentPower = Math.min(radiator.powerDemand, availablePower);
          radiator.currentPower = lerp(radiator.currentPower, currentPower, dt);

          const radiatorCoolingRateMultiplier = radiator.faulty ? 0.5 : 1;
          radiator.efficiency = radiatorCoolingRateMultiplier * (radiator.currentPower / radiator.maxPower);
          radiator.coolingRate = radiator.efficiency * radiator.maxCoolingRate;
          systemOperatingPower = radiator.currentPower;
        } else if (sys === ShipSystem.THRUSTERS) {
          thrusters.powerDemand = Math.min(thrusters.powerDemand, thrusters.maxPower);

          const currentPower = Math.min(thrusters.powerDemand, availablePower);
          thrusters.currentPower = lerp(thrusters.currentPower, currentPower, 0.5 * dt);
          thrusters.velocity = (thrusters.currentPower / thrusters.maxPower) * thrusters.maxVelocity;
          thrusters.distanceToRelay = Math.max(0, thrusters.distanceToRelay - thrusters.velocity * dt);

          const powRatio = thrusters.currentPower / thrusters.maxPower;
          engineCSprite.opacity = powRatio * powRatio;
          engineLSprite.opacity = powRatio * powRatio;
          engineRSprite.opacity = powRatio * powRatio;

          engineCSprite.offset[0] = lerp(-210, -220, powRatio);
          engineLSprite.offset[0] = lerp(-200, -210, powRatio);
          engineRSprite.offset[0] = lerp(-200, -210, powRatio);

          systemOperatingPower = thrusters.currentPower;
        } else if (sys === ShipSystem.SHIELD) {
          if (shield.charging && availablePower > 0.1) {
            const currentPower = Math.min(shield.maxPower, availablePower);
            shield.currentPower = lerp(shield.currentPower, currentPower, dt);
            shield.chargeRate = (shield.currentPower / shield.maxPower) * shield.maxChargeRate;
            systemOperatingPower = shield.currentPower;
          } else if (shield.strength > 0) {
            shield.currentPower = lerp(shield.currentPower, 0, dt);
            shield.chargeRate = 0;
          }

          const netChargingRate = shield.chargeRate - shield.dischargeRate * shield.dischargeRateMultiplier;
          shield.strength = clamp(shield.strength + netChargingRate * dt, 0, shield.maxStrength);

          const strengthRatio = shield.strength / shield.maxStrength;
          shieldSprite.opacity = Math.pow(strengthRatio, 1.5);
        } else if (sys === ShipSystem.OXYGEN) {
          if (oxygen.enabled && availablePower > 0.1) {
            const currentPower = Math.min(oxygen.maxPower, availablePower);
            oxygen.currentPower = lerp(oxygen.currentPower, currentPower, dt);

            const productionRate = (oxygen.currentPower / oxygen.maxPower) * oxygen.maxProductionRate;
            oxygen.productionRate = lerp(oxygen.productionRate, productionRate, dt);

            systemOperatingPower = oxygen.currentPower;
          } else if (oxygen.productionRate > 0) {
            oxygen.currentPower = lerp(oxygen.currentPower, 0, dt);
            oxygen.productionRate = lerp(oxygen.productionRate, 0, dt);
          }

          const hullIntegrity = hull.strength / hull.maxStrength;
          oxygen.consumptionRate = lerp(
            oxygen.minConsumptionRate,
            oxygen.maxConsumptionRate,
            1 - hullIntegrity * hullIntegrity * hullIntegrity * hullIntegrity,
          );

          const netProductionRate = (oxygen.productionRate - oxygen.consumptionRate) * dt;
          oxygen.level = clamp(oxygen.level + netProductionRate, 0, oxygen.maxLevel);
        }

        availablePower -= systemOperatingPower;
      }

      emitEvent(ShipEvent.SYSTEMS_UPDATED, ship);

      if (oxygen.level <= 0) {
        emitEvent(ShipEvent.MISSION_FAILED, FailReason.OXYGEN_DEPLETED);
        state.alive = false;
      } else if (hull.strength <= 0) {
        emitEvent(ShipEvent.MISSION_FAILED, FailReason.HULL_DESTROYED);
        state.alive = false;
      }
    }
  },
  react: {
    [ShipEvent.APPLY_DAMAGE]: ({ data, entities }) => {
      for (const ship of entities) {
        const hull = getEntityComponent(ship, $hull)!;
        const shield = getEntityComponent(ship, $shield)!;

        const damage = data as number;

        if (shield.strength >= damage) {
          shield.strength -= damage;
        } else {
          const deficit = damage - shield.strength;
          shield.strength = 0;
          hull.strength = Math.max(0, hull.strength - deficit);
        }
      }
    },
    [ShipEvent.SET_REACTOR_HEATING_RATE_MULTIPLIER]: ({ data, entities }) => {
      for (const ship of entities) {
        const reactor = getEntityComponent(ship, $reactor)!;
        reactor.heatingRateMultiplier = data as number;
      }
    },
    [ShipEvent.SET_SHIELD_DISCHARGE_RATE_MULTIPLIER]: ({ data, entities }) => {
      for (const ship of entities) {
        const shield = getEntityComponent(ship, $shield)!;
        shield.dischargeRateMultiplier = data as number;
      }
    },
    [ShipEvent.SET_RADIATOR_POWER_DEMAND]: ({ data, entities }) => {
      for (const ship of entities) {
        const radiator = getEntityComponent(ship, $radiator)!;
        radiator.powerDemand = data as number;
      }
    },
    [ShipEvent.TOGGLE_RADIATOR_FAULT]: ({ data, entities }) => {
      for (const ship of entities) {
        const radiator = getEntityComponent(ship, $radiator)!;
        const sparks = getEntityComponent(ship, $animatedSprite, "sparks")!;
        radiator.faulty = data as boolean;
        sparks.opacity = radiator.faulty ? 1 : 0;
      }
    },
    [ShipEvent.SET_THRUSTERS_POWER_DEMAND]: ({ data, entities }) => {
      for (const ship of entities) {
        const thrusters = getEntityComponent(ship, $thrusters)!;
        thrusters.powerDemand = data as number;
      }
    },
    [ShipEvent.TOGGLE_SHIELD_CHARGE]: ({ entities }) => {
      for (const ship of entities) {
        const shield = getEntityComponent(ship, $shield)!;
        shield.charging = !shield.charging;
      }
    },
    [ShipEvent.TOGGLE_OXYGEN_PRODUCTION]: ({ entities }) => {
      for (const ship of entities) {
        const oxygen = getEntityComponent(ship, $oxygen)!;
        oxygen.enabled = !oxygen.enabled;
      }
    },
  },
});
