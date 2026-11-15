import { createSystem } from "gamekit-engine/core/system";
import {
  $hazards,
  $hull,
  $radiator,
  $reactor,
  $shield,
  $thrusters,
  FailReason,
  ShipEvent,
} from "@/scenes/gameplay/systems/ship-manager.ts";
import { Entity, getEntityComponent } from "gamekit-engine/core/entity";
import { debug, getTimeDelta } from "gamekit-engine/utils/helpers";
import { emitEvent } from "gamekit-engine/core/scene";
import { randFloat } from "gamekit-engine/utils/math";

export interface Hazard {
  type: "meteorite-impact" | "solar-flare" | "radiator-fault" | "dust-cloud";
  active: boolean;
  delay: number;
  onstart?: (ship: Entity) => void;
  onupdate?: (ship: Entity) => void;
  onend?: (ship: Entity) => void;
}

export enum HazardEvent {
  HAZARD_SELECTED = "HAZARD_SELECTED",
}

export const hazardScheduler = createSystem({
  name: "hazard-scheduler",
  updateIntervalMs: 20000,
  createState() {
    return {
      ship: null as Entity | null,
    };
  },
  update({ state }) {
    if (state.ship) {
      const hull = getEntityComponent(state.ship, $hull)!;
      const reactor = getEntityComponent(state.ship, $reactor)!;
      const radiator = getEntityComponent(state.ship, $radiator)!;
      const shield = getEntityComponent(state.ship, $shield)!;
      const config = getEntityComponent(state.ship, $hazards)!;

      const hullCondition = categorize(hull.strength, [
        ["critical", 0],
        ["weak", 0.2 * hull.maxStrength],
        ["strong", 0.5 * hull.maxStrength],
      ]);

      const reactorCondition = categorize(reactor.heat, [
        ["stable", 0],
        ["strained", reactor.heatTolerance],
        ["critical", 0.85 * reactor.maxHeat],
      ]);

      const radiatorCondition = categorize(radiator.coolingRateMultiplier, [
        ["normal", 0],
        ["faulty", 1],
      ]);

      const weights = { ...config.weights };

      // If radiator is faulty, prevent another fault eligibility
      if (radiatorCondition === "faulty") {
        weights.none += weights["radiator-fault"];
        weights["radiator-fault"] = 0;
      }

      // If hull is critical, reduce probability of meteorite impact
      if (hullCondition === "critical") {
        const weightReduction = weights["meteorite-impact"] * (1 - config.crits.hull);
        weights["meteorite-impact"] -= weightReduction;
        weights.none += weightReduction;
      }

      // If reactor is critical, reduce probability of solar flare
      if (reactorCondition === "critical") {
        const weightReduction = weights["solar-flare"] * (1 - config.crits.reactor);
        weights["solar-flare"] -= weightReduction;
        weights.none += weightReduction;
      }

      // Select a random threshold and stack up the hazard weights,
      // selecting the first one which causes cumulative to exceed the threshold
      const selectThreshold = randFloat(0, 1);
      const weightEntries = Object.entries(weights);
      let cumulativeWeight = 0;
      let hazardType: Hazard["type"] | null = null;
      let hazard: Hazard | null = null;

      for (const [type, weight] of weightEntries) {
        cumulativeWeight += weight;

        if (cumulativeWeight >= selectThreshold) {
          hazardType = type === "none" ? null : (type as Hazard["type"]);
          debug(`${type} - ${cumulativeWeight.toFixed(2)}/${selectThreshold.toFixed(2)}`);
          break;
        }
      }

      if (hazardType) {
        hazard = (() => {
          switch (hazardType) {
            case "meteorite-impact":
              return createMeteoriteHazard(0.45 * shield.maxStrength);
            case "solar-flare":
              return createSolarFlareHazard(3.5);
            case "radiator-fault":
              return createRadiatorFaultHazard();
            case "dust-cloud":
              return createDustCloudHazard(0.075 * shield.maxStrength);
          }
        })();
      }

      emitEvent(HazardEvent.HAZARD_SELECTED, hazard);
    }
  },
  react: {
    [ShipEvent.UPDATED]: ({ state, data: ship }) => {
      state.ship = ship;
    },
    [FailReason.OXYGEN_DEPLETED]: ({ state }) => {
      state.ship = null;
    },
    [FailReason.HULL_DESTROYED]: ({ state }) => {
      state.ship = null;
    },
  },
});

export const hazardManager = createSystem({
  name: "hazard-manager",
  createState() {
    return {
      ship: null as Entity | null,
      hazard: null as Hazard | null,
    };
  },
  update({ state }) {
    if (state.ship) {
      const dt = getTimeDelta();
      const activeHazard = state.hazard;

      if (activeHazard) {
        if (activeHazard.delay > 0) {
          activeHazard.delay = Math.max(0, activeHazard.delay - dt);
        } else if (!activeHazard.active) {
          activeHazard.active = true;
          activeHazard.onstart?.(state.ship);
        }

        if (activeHazard.active) {
          activeHazard.onupdate?.(state.ship);
        }
      }
    }
  },
  react: {
    [ShipEvent.UPDATED]: ({ state, data: ship }) => {
      state.ship = ship;
    },
    [FailReason.OXYGEN_DEPLETED]: ({ state }) => {
      state.hazard?.onend?.(state.ship!);
      state.ship = null;
    },
    [FailReason.HULL_DESTROYED]: ({ state }) => {
      state.hazard?.onend?.(state.ship!);
      state.ship = null;
    },
    [HazardEvent.HAZARD_SELECTED]: ({ state, data: hazard }) => {
      state.hazard?.onend?.(state.ship!);
      state.hazard = hazard;
    },
  },
});

function categorize<const T extends [string, number]>(value: number, categories: T[]): T[0] {
  const descCategories = categories.toSorted((a, b) => b[1] - a[1]);
  for (const [label, start] of descCategories) if (value >= start) return label;
  throw new Error("invalid categories");
}

function createMeteoriteHazard(damage: number) {
  return {
    type: "meteorite-impact",
    active: false,
    delay: 5,
    onstart(ship) {
      const shield = getEntityComponent(ship, $shield)!;
      const hull = getEntityComponent(ship, $hull)!;

      if (damage - shield.strength > 0) {
        const excessDamage = damage - shield.strength;

        shield.strength = 0;
        hull.strength = Math.max(0, hull.strength - excessDamage);
      } else shield.strength -= damage;
    },
  } satisfies Hazard as Hazard;
}

function createRadiatorFaultHazard() {
  return {
    type: "radiator-fault",
    active: true,
    delay: 0,
    onstart(ship) {
      const radiator = getEntityComponent(ship, $radiator)!;
      radiator.coolingRateMultiplier = 0.5;
    },
    onend(ship) {
      const radiator = getEntityComponent(ship, $radiator)!;
      radiator.coolingRateMultiplier = 1;
    },
  } satisfies Hazard as Hazard;
}

function createSolarFlareHazard(damageMultiplier: number) {
  return {
    type: "solar-flare",
    active: false,
    delay: 5,
    onstart(ship) {
      const shield = getEntityComponent(ship, $shield)!;
      shield.dischargeRateMultiplier = damageMultiplier;
    },
    onupdate(ship) {
      const shield = getEntityComponent(ship, $shield)!;
      const reactor = getEntityComponent(ship, $reactor)!;

      reactor.heatingRateMultiplier = shield.strength <= 0 ? damageMultiplier : 1;
    },
    onend(ship) {
      const reactor = getEntityComponent(ship, $reactor)!;
      const shield = getEntityComponent(ship, $shield)!;
      reactor.heatingRateMultiplier = 1;
      shield.dischargeRateMultiplier = 1;
    },
  } satisfies Hazard as Hazard;
}

function createDustCloudHazard(maxDamage: number) {
  return {
    type: "dust-cloud",
    active: false,
    delay: 5,
    onupdate(ship) {
      const dt = getTimeDelta();
      const hull = getEntityComponent(ship, $hull)!;
      const shield = getEntityComponent(ship, $shield)!;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const velRatio = thrusters.velocity / thrusters.maxVelocity;
      const damage = Math.pow(velRatio, 1.5) * maxDamage;

      if (shield.strength > 0) {
        shield.strength = Math.max(0, shield.strength - damage * dt);
      } else if (hull.strength > 0) {
        hull.strength = Math.max(0, hull.strength - damage * dt);
      }
    },
  } satisfies Hazard as Hazard;
}
