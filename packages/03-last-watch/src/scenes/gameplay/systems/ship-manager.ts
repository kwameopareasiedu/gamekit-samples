import { createComponentFactory } from "gamekit-engine/core/component";
import { createEntity, getEntityComponent } from "gamekit-engine/core/entity";
import { emitEvent, removeEntity } from "gamekit-engine/core/scene";
import { createSystem } from "gamekit-engine/core/system";
import { $sprite, $transform } from "gamekit-engine/prefabs/component";
import { getTimeDelta } from "gamekit-engine/utils/helpers";
import { clamp, lerp } from "gamekit-engine/utils/math";

export enum ShipEvent {
  SYSTEM_UPDATED = "SYSTEM_UPDATED",
  SET_RADIATOR_POWER_DEMAND = "SET_RADIATOR_POWER_DEMAND",
  SET_THRUSTERS_POWER_DEMAND = "SET_THRUSTERS_POWER_DEMAND",
  TOGGLE_SHIELD_CHARGE = "TOGGLE_SHIELD_CHARGE",
  TOGGLE_OXYGEN_PRODUCTION = "TOGGLE_OXYGEN_PRODUCTION",
  OXYGEN_DEPLETED = "OXYGEN_DEPLETED",
  HULL_DESTROYED = "HULL_DESTROYED",
}

export enum ShipSystem {
  RADIATOR = "RADIATOR",
  THRUSTERS = "THRUSTERS",
  SHIELD = "SHIELD",
  OXYGEN = "OXYGEN",
}

export const $hull = createComponentFactory({
  name: "hull",
  get: () => ({
    /* Ship hull integrity */
    integrity: 1,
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
    /* Efficiency of radiator (coolingRate / maxCoolingRate) */
    efficiency: 0,
    /* Coolant leakage indicator */
    fault: false,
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
  get: (args: { initialStrength: number }) => ({
    /* Max power draw from reactor */
    maxPower: 3500,
    /* Current power supplied by reactor */
    currentPower: 0,
    /* Indicates whether shields are charging (set by player) */
    charging: false,
    /* Shield strength (Discharges over time when not charging) */
    strength: args.initialStrength,
    /* Max shield strength */
    maxStrength: 5000,
    /* Max charging rate if current power == required power */
    maxChargeRate: 75,
    /* Current charging rate (currentPower / maxPower * maxChargingRate) */
    chargeRate: 0,
    /* Rate of charge loss when disabled */
    dischargeRate: 12,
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
    /* Oxygen discharge rate (minConsumptionRate + Math.max(0, 2 * (1 - hull.integrity) * minConsumptionRate)) */
    consumptionRate: 0,
  }),
});

export function createShip(config: {
  reactor: Omit<Parameters<typeof $reactor>[0], "hmr">;
  radiator: Omit<Parameters<typeof $radiator>[0], "hmr">;
  thrusters: Omit<Parameters<typeof $thrusters>[0], "hmr">;
  shield: Omit<Parameters<typeof $shield>[0], "hmr">;
  oxygen: Omit<Parameters<typeof $oxygen>[0], "hmr">;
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
    $hull(),
    $reactor(config.reactor),
    $radiator(config.radiator),
    $thrusters(config.thrusters),
    $shield(config.shield),
    $oxygen(config.oxygen),
  ]);
}

export const shipConfigs = {
  cadet: {
    reactor: { maxHeatingRate: 500, heatTolerance: 3500, maxHeat: 10000 },
    radiator: { maxCoolingRate: 350 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 4000 },
    oxygen: {},
  },
  standard: {
    reactor: { maxHeatingRate: 550, heatTolerance: 2500, maxHeat: 8000 },
    radiator: { maxCoolingRate: 300 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 3000 },
    oxygen: {},
  },
  redline: {
    reactor: { maxHeatingRate: 700, heatTolerance: 2000, maxHeat: 8000 },
    radiator: { maxCoolingRate: 200 },
    thrusters: { maxVelocity: 1.1 },
    shield: { initialStrength: 2000 },
    oxygen: {},
  },
} as const;

export const shipManager = createSystem({
  name: "ship-manager",
  deps: [$hull, $reactor, $thrusters, $radiator, $shield, $oxygen],
  createState() {
    return {
      powerOrder: [ShipSystem.RADIATOR, ShipSystem.THRUSTERS, ShipSystem.SHIELD, ShipSystem.OXYGEN],
    };
  },
  start({ entities }) {
    for (const ship of entities) {
      const hull = getEntityComponent(ship, $hull)!;
      const reactor = getEntityComponent(ship, $reactor)!;
      const radiator = getEntityComponent(ship, $radiator)!;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const shield = getEntityComponent(ship, $shield)!;
      const oxygen = getEntityComponent(ship, $oxygen)!;

      emitEvent(ShipEvent.SYSTEM_UPDATED, hull);
      emitEvent(ShipEvent.SYSTEM_UPDATED, reactor);
      emitEvent(ShipEvent.SYSTEM_UPDATED, radiator);
      emitEvent(ShipEvent.SYSTEM_UPDATED, thrusters);
      emitEvent(ShipEvent.SYSTEM_UPDATED, shield);
      emitEvent(ShipEvent.SYSTEM_UPDATED, oxygen);
    }
  },
  update({ entities, state }) {
    const dt = getTimeDelta();
    const { powerOrder } = state;

    for (const ship of entities) {
      const hull = getEntityComponent(ship, $hull)!;
      const reactor = getEntityComponent(ship, $reactor)!;
      const radiator = getEntityComponent(ship, $radiator)!;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const shield = getEntityComponent(ship, $shield)!;
      const oxygen = getEntityComponent(ship, $oxygen)!;
      const reactorGlowSprite = getEntityComponent(ship, $sprite, { id: "glow" })!;
      const shieldSprite = getEntityComponent(ship, $sprite, { id: "shield" })!;
      const engineCSprite = getEntityComponent(ship, $sprite, { id: "eng-c" })!;
      const engineLSprite = getEntityComponent(ship, $sprite, { id: "eng-l" })!;
      const engineRSprite = getEntityComponent(ship, $sprite, { id: "eng-r" })!;

      reactor.powerDemand =
        thrusters.powerDemand +
        radiator.powerDemand +
        (oxygen.enabled ? oxygen.maxPower : 0) +
        (shield.charging ? shield.maxPower : 0);
      const maxOutputPower = reactor.maxPower * reactor.integrity * reactor.efficiency;
      const outputPower = Math.min(reactor.powerDemand, maxOutputPower);
      reactor.outputPower = lerp(reactor.outputPower, outputPower, dt);
      reactor.heatingRate = (reactor.outputPower / reactor.maxPower) * reactor.maxHeatingRate;

      const effectiveHeatingRate = reactor.heatingRate - radiator.coolingRate;
      reactor.heat = clamp(reactor.heat + effectiveHeatingRate * dt, 0, reactor.maxHeat);

      const excessHeat = Math.max(0, reactor.heat - reactor.heatTolerance);
      reactor.efficiency = Math.max(0, 1 - excessHeat / reactor.maxHeat);

      if (reactor.heat >= reactor.maxHeat && reactor.integrity > 0) {
        reactor.integrity = Math.max(0, reactor.integrity - reactor.integrityLossRate * dt);
      }

      reactorGlowSprite.opacity = Math.min(1, reactor.heat / reactor.maxHeat);

      // Power distribution
      let availablePower = reactor.outputPower;

      for (const sys of powerOrder) {
        let systemOperatingPower = 0;

        if (sys === ShipSystem.RADIATOR) {
          radiator.powerDemand = Math.min(radiator.powerDemand, radiator.maxPower);

          const currentPower = Math.min(radiator.powerDemand, availablePower);
          radiator.currentPower = lerp(radiator.currentPower, currentPower, dt);

          const faultMultiplier = radiator.fault ? 0.5 : 1;
          radiator.efficiency = faultMultiplier * (radiator.currentPower / radiator.maxPower);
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

          const netChargingRate = shield.chargeRate - shield.dischargeRate;
          shield.strength = clamp(shield.strength + netChargingRate * dt, 0, shield.maxStrength);

          const strRatio = shield.strength / shield.maxStrength;
          shieldSprite.opacity = Math.pow(strRatio, 1.5);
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

          oxygen.consumptionRate =
            oxygen.minConsumptionRate + Math.max(0, 2 * (1 - hull.integrity) * oxygen.minConsumptionRate);

          const netProductionRate = (oxygen.productionRate - oxygen.consumptionRate) * dt;
          oxygen.level = clamp(oxygen.level + netProductionRate, 0, oxygen.maxLevel);
        }

        availablePower -= systemOperatingPower;
      }

      emitEvent(ShipEvent.SYSTEM_UPDATED, hull);
      emitEvent(ShipEvent.SYSTEM_UPDATED, reactor);
      emitEvent(ShipEvent.SYSTEM_UPDATED, radiator);
      emitEvent(ShipEvent.SYSTEM_UPDATED, thrusters);
      emitEvent(ShipEvent.SYSTEM_UPDATED, shield);
      emitEvent(ShipEvent.SYSTEM_UPDATED, oxygen);

      if (oxygen.level <= 0) {
        emitEvent(ShipEvent.OXYGEN_DEPLETED);
        removeEntity(ship);
      } else if (hull.integrity <= 0) {
        emitEvent(ShipEvent.HULL_DESTROYED);
        removeEntity(ship);
      }
    }
  },
  react: {
    [ShipEvent.SET_RADIATOR_POWER_DEMAND]: ({ data, entities }) => {
      for (const ship of entities) {
        const radiator = getEntityComponent(ship, $radiator)!;
        radiator.powerDemand = data as number;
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
