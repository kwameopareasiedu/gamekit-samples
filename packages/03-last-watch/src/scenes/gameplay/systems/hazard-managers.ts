import { createSystem } from "gamekit-engine/core/system";
import { $hazards, $hull, $radiator, $reactor, ShipEvent } from "@/scenes/gameplay/systems/ship-manager.ts";
import { createEntity, Entity, getEntityComponent } from "gamekit-engine/core/entity";
import { debug, getTimeDelta } from "gamekit-engine/utils/helpers";
import { addEntity, emitEvent, removeEntity } from "gamekit-engine/core/scene";
import { randFloat, vectorNorm, vectorSqrDistance } from "gamekit-engine/utils/math";
import { createComponentFactory } from "gamekit-engine/core/component";
import { $sprite, $transform } from "gamekit-engine/prefabs/component";
import { getResolution } from "gamekit-engine/core/app";
import { Hazard } from "@/scenes/gameplay/systems/types";

export enum HazardEvent {
  CURRENT_HAZARD = "CURRENT_HAZARD",
}

const $meteorite = createComponentFactory({
  name: "meteorite",
  get: (args: { target: [number, number]; dir: [number, number]; speed: number; damage: number }) => {
    return { ...args, lifetime: 10 };
  },
  deps: [$transform],
});

const $solarFlareMarker = createComponentFactory({ name: "solar-flare-marker", get: () => ({}) });
const $radiatorFaultMarker = createComponentFactory({ name: "radiator-fault-marker", get: () => ({}) });
const $dustCloudMarker = createComponentFactory({ name: "dust-cloud-marker", get: () => ({}) });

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

      // If radiator is already faulty, prevent another fault
      if (radiatorCondition === "faulty") {
        weights.NONE += weights.RADIATOR_FAULT;
        weights.RADIATOR_FAULT = 0;
      }

      // If hull is critical, reduce probability of meteorite impact
      if (hullCondition === "critical") {
        const weightReduction = weights.METEORITE_IMPACT * (1 - config.crits.hull);
        weights.METEORITE_IMPACT -= weightReduction;
        weights.NONE += weightReduction;
      }

      // If reactor is critical, reduce probability of solar flare
      if (reactorCondition === "critical") {
        const weightReduction = weights.SOLAR_FLARE * (1 - config.crits.reactor);
        weights.SOLAR_FLARE -= weightReduction;
        weights.NONE += weightReduction;
      }

      // Select a random threshold and stack up the hazard weights
      const selectThreshold = randFloat(0, 1);
      const weightEntries = Object.entries(weights);
      let cumulativeWeight = 0;
      let hazard: Hazard = Hazard.NONE;

      for (const [type, weight] of weightEntries) {
        cumulativeWeight += weight;

        // Select first hazard type which causes the cumulative to exceed the threshold
        if (cumulativeWeight >= selectThreshold) {
          hazard = type as Hazard;
          debug(`${type} - ${cumulativeWeight.toFixed(2)}/${selectThreshold.toFixed(2)}`);
          break;
        }
      }

      emitEvent(HazardEvent.CURRENT_HAZARD, hazard);
    }
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ state, data: ship }) => {
      state.ship = ship;
    },
    [ShipEvent.MISSION_FAILED]: ({ state }) => {
      state.ship = null;
    },
  },
});

export const meteoriteManager = createSystem({
  name: "meteorite-manager",
  deps: [$meteorite],
  createState() {
    return {
      hitThreshold: 1000,
    };
  },
  update({ entities, state }) {
    for (const meteorite of entities) {
      const markerComponent = getEntityComponent(meteorite, $meteorite)!;
      const { damage, target, speed, dir } = markerComponent;
      const { pos } = getEntityComponent(meteorite, $transform)!;
      const dt = getTimeDelta();

      pos[0] = pos[0] + dir[0] * speed * dt;
      pos[1] = pos[1] + dir[1] * speed * dt;
      markerComponent.lifetime -= dt;

      if (markerComponent.lifetime <= 0 || vectorSqrDistance(pos, target) < state.hitThreshold) {
        if (vectorSqrDistance(pos, target) < state.hitThreshold) {
          emitEvent(ShipEvent.APPLY_DAMAGE, damage);
        }

        removeEntity(meteorite);
        emitEvent(HazardEvent.CURRENT_HAZARD, Hazard.NONE);
      }
    }
  },
  react: {
    [HazardEvent.CURRENT_HAZARD]: ({ data }) => {
      const hazard = data as Hazard;

      if (hazard === Hazard.METEORITE_IMPACT) {
        const res = getResolution();
        const start = [randFloat(0.75, 1.25) * res[0], randFloat(-0.5, 0.5) * res[0]] as [number, number];
        const target = [randFloat(-200, 200), randFloat(-60, 60)] as [number, number];
        const dir = vectorNorm([target[0] - start[0], target[1] - start[1]]);
        const damage = randFloat(500, 1600);
        const speed = randFloat(250, 500);

        addEntity(
          createEntity("meteorite", [
            $transform({ pos: start, scale: [0.1, 0.1] }),
            $sprite({ src: "images/meteorite.png", layer: 4, size: [205, 184] }),
            $meteorite({ damage, target, dir, speed }),
          ]),
        );
      }
    },
  },
});

// /** @deprecated Replace with systems for individual hazards */
// export const hazardEffector = createSystem({
//   name: "hazard-manager",
//   createState() {
//     return {
//       ship: null as Entity | null,
//       hazard: null as Hazard | null,
//     };
//   },
//   update({ state }) {
//     if (state.ship) {
//       const dt = getTimeDelta();
//       const activeHazard = state.hazard;
//
//       if (activeHazard) {
//         if (activeHazard.delay > 0) {
//           activeHazard.delay = Math.max(0, activeHazard.delay - dt);
//         } else if (!activeHazard.active) {
//           activeHazard.active = true;
//           activeHazard.onstart?.(state.ship);
//         }
//
//         if (activeHazard.active) {
//           activeHazard.onupdate?.(state.ship);
//         }
//       }
//     }
//   },
//   react: {
//     [ShipEvent.SYSTEMS_UPDATED]: ({ state, data: ship }) => {
//       state.ship = ship;
//     },
//     [ShipEvent.MISSION_FAILED]: ({ state }) => {
//       state.hazard?.onend?.(state.ship!);
//       state.ship = null;
//     },
//     [HazardEvent.HAZARD_SELECTED]: ({ state, data: hazard }) => {
//       state.hazard?.onend?.(state.ship!);
//       state.hazard = hazard;
//     },
//   },
// });

function categorize<const T extends [string, number]>(value: number, categories: T[]): T[0] {
  const descCategories = categories.toSorted((a, b) => b[1] - a[1]);
  for (const [label, start] of descCategories) if (value >= start) return label;
  throw new Error("invalid categories");
}

// function createMeteoriteHazard(damage: number) {
//   return {
//     type: "meteorite-impact",
//     active: false,
//     delay: 5,
//     onstart(ship) {
//       const shield = getEntityComponent(ship, $shield)!;
//       const hull = getEntityComponent(ship, $hull)!;
//
//       if (damage - shield.strength > 0) {
//         const excessDamage = damage - shield.strength;
//
//         shield.strength = 0;
//         hull.strength = Math.max(0, hull.strength - excessDamage);
//       } else shield.strength -= damage;
//     },
//   } satisfies Hazard as Hazard;
// }
//
// function createRadiatorFaultHazard() {
//   return {
//     type: "radiator-fault",
//     active: true,
//     delay: 0,
//     onstart(ship) {
//       const radiator = getEntityComponent(ship, $radiator)!;
//       radiator.coolingRateMultiplier = 0.5;
//     },
//     onend(ship) {
//       const radiator = getEntityComponent(ship, $radiator)!;
//       radiator.coolingRateMultiplier = 1;
//     },
//   } satisfies Hazard as Hazard;
// }
//
// function createSolarFlareHazard(reactorHeatingRateMultiplier: number, shieldDischargeRateMultiplier: number) {
//   return {
//     type: "solar-flare",
//     active: false,
//     delay: 5,
//     onstart(ship) {
//       const shield = getEntityComponent(ship, $shield)!;
//       shield.dischargeRateMultiplier = shieldDischargeRateMultiplier;
//     },
//     onupdate(ship) {
//       const shield = getEntityComponent(ship, $shield)!;
//       const reactor = getEntityComponent(ship, $reactor)!;
//
//       reactor.heatingRateMultiplier = shield.strength <= 0 ? reactorHeatingRateMultiplier : 1;
//     },
//     onend(ship) {
//       const reactor = getEntityComponent(ship, $reactor)!;
//       const shield = getEntityComponent(ship, $shield)!;
//       reactor.heatingRateMultiplier = 1;
//       shield.dischargeRateMultiplier = 1;
//     },
//   } satisfies Hazard as Hazard;
// }
//
// function createDustCloudHazard(maxDamage: number) {
//   return {
//     type: "dust-cloud",
//     active: false,
//     delay: 5,
//     onupdate(ship) {
//       const dt = getTimeDelta();
//       const hull = getEntityComponent(ship, $hull)!;
//       const shield = getEntityComponent(ship, $shield)!;
//       const thrusters = getEntityComponent(ship, $thrusters)!;
//       const velRatio = thrusters.velocity / thrusters.maxVelocity;
//       const damage = Math.pow(velRatio, 1.5) * maxDamage;
//
//       if (shield.strength > 0) {
//         shield.strength = Math.max(0, shield.strength - damage * dt);
//       } else if (hull.strength > 0) {
//         hull.strength = Math.max(0, hull.strength - damage * dt);
//       }
//     },
//   } satisfies Hazard as Hazard;
// }
