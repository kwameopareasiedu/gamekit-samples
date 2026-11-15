import { createSystem } from "gamekit-engine/core/system";
import { $hull, $radiator, $reactor, $shield, $thrusters, ShipEvent } from "@/scenes/gameplay/systems/ship-manager.ts";
import { Entity, getEntityComponent } from "gamekit-engine/core/entity";
import { debug, getTimeDelta } from "gamekit-engine/utils/helpers";
import { emitEvent } from "gamekit-engine/core/scene";
import { randFloat } from "gamekit-engine/utils/math";

export enum HazardEvent {
  SET = "SET-HAZARD",
}

export interface Hazard {
  type: "meteorite" | "solar-flare" | "radiator-fault" | "dust-cloud";
  active: boolean;
  delay: number;
  onstart?: (ship: Entity) => void;
  onupdate?: (ship: Entity) => void;
  onend?: (ship: Entity) => void;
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

      const shieldCondition = categorize(shield.strength, [
        ["depleted", 0],
        ["weak", 0.01 * shield.maxStrength],
        ["strong", 0.35 * shield.maxStrength],
      ]);

      const eligibleHazardTypes: Hazard["type"][] = [];

      // TODO: Eligibility dependent should be based on ship config
      if (radiatorCondition === "normal" && (reactorCondition === "stable" || reactorCondition === "strained")) {
        eligibleHazardTypes.push("radiator-fault");
      }

      if (shieldCondition === "strong" || (shieldCondition === "weak" && hullCondition === "strong")) {
        eligibleHazardTypes.push("meteorite");
        eligibleHazardTypes.push("solar-flare");
      }

      if (shieldCondition === "strong" || shieldCondition === "weak") {
        eligibleHazardTypes.push("dust-cloud");
      }

      debug("Eligible hazards", eligibleHazardTypes);

      const selectedHazardTypes: Hazard["type"][] = [];

      for (const type of eligibleHazardTypes) {
        if (type === "meteorite" && randFloat(0, 1) < 0.38) selectedHazardTypes.push(type);
        if (type === "solar-flare" && randFloat(0, 1) < 0.27) selectedHazardTypes.push(type);
        if (type === "radiator-fault" && randFloat(0, 1) < 0.35) selectedHazardTypes.push(type);
        if (type === "dust-cloud" && randFloat(0, 1) < 0.23) selectedHazardTypes.push(type);
      }

      debug("Selected hazards", selectedHazardTypes);

      const hazards: Hazard[] = [];

      for (const type of selectedHazardTypes) {
        if (type === "meteorite") hazards.push(createMeteoriteHazard(0.45 * shield.maxStrength));
        if (type === "solar-flare") hazards.push(createSolarFlareHazard(3.5));
        if (type === "radiator-fault") hazards.push(createRadiatorFaultHazard());
        if (type === "dust-cloud") hazards.push(createDustCloudHazard(0.075 * shield.maxStrength));
      }

      emitEvent(HazardEvent.SET, hazards);
    }
  },
  react: {
    [ShipEvent.UPDATED]: ({ state, data: ship }) => {
      state.ship = ship;
    },
    [ShipEvent.OXYGEN_DEPLETED]: ({ state }) => {
      state.ship = null;
    },
    [ShipEvent.HULL_DESTROYED]: ({ state }) => {
      state.ship = null;
    },
  },
});

export const hazardManager = createSystem({
  name: "hazard-manager",
  createState() {
    return {
      ship: null as Entity | null,
      hazards: [] as Hazard[],
    };
  },
  update({ state }) {
    if (state.ship) {
      const dt = getTimeDelta();

      for (const hz of state.hazards) {
        if (hz.delay > 0) {
          hz.delay = Math.max(0, hz.delay - dt);
        } else if (!hz.active) {
          hz.active = true;
          hz.onstart?.(state.ship);
        }

        if (hz.active){
          hz.onupdate?.(state.ship);
        }
      }
    }
  },
  react: {
    [ShipEvent.UPDATED]: ({ state, data: ship }) => {
      state.ship = ship;
    },
    [ShipEvent.OXYGEN_DEPLETED]: ({ state }) => {
      for (const hz of state.hazards) hz.onend?.(state.ship!);
      state.ship = null;
    },
    [ShipEvent.HULL_DESTROYED]: ({ state }) => {
      for (const hz of state.hazards) hz.onend?.(state.ship!);
      state.ship = null;
    },
    [HazardEvent.SET]: ({ state, data: hazards }) => {
      for (const hz of state.hazards) hz.onend?.(state.ship!);
      state.hazards = hazards;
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
    type: "meteorite",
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
