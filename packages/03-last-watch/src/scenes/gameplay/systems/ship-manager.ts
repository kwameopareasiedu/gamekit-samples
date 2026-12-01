import { getEntityComponent } from "gamekit-engine/core/entity";
import { emitEvent, scheduleTask } from "gamekit-engine/core/scene";
import { createSystem } from "gamekit-engine/core/system";
import { $animatedSprite, $sprite } from "gamekit-engine/core/prefabs";
import { getTimeDelta } from "gamekit-engine/utils/helpers";
import { clamp, lerp } from "gamekit-engine/utils/math";
import {
  $hull,
  $oxygen,
  $radiator,
  $reactor,
  $shield,
  $stats,
  $thrusters,
  FailReason,
  ShipEvent,
  ShipSystem,
} from "@/scenes/gameplay/models/ship.ts";
import { HazardEvent } from "@/scenes/gameplay/models/hazard.ts";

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
      const stats = getEntityComponent(ship, $stats)!;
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
          stats.distanceToRelay = Math.max(0, stats.distanceToRelay - thrusters.velocity * dt);

          if (
            stats.distanceToRelay / stats.maxDistanceToRelay <= 1 - stats.finalStretchRatio &&
            !stats.approachingRelay
          ) {
            stats.approachingRelay = true;
            emitEvent(ShipEvent.APPROACHING_RELAY);
            emitEvent(HazardEvent.DISABLE_HAZARDS);
          }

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

      if (stats.distanceToRelay === 0) {
        state.alive = false;
        scheduleTask(10000, () => emitEvent(ShipEvent.MISSION_SUCCESS));
      } else if (oxygen.level <= 0) {
        emitEvent(ShipEvent.FAILED_MISSION, FailReason.OXYGEN_DEPLETED);
        emitEvent(HazardEvent.DISABLE_HAZARDS);
        thrusters.powerDemand = 0;
        state.alive = false;
      } else if (hull.strength <= 0) {
        emitEvent(ShipEvent.FAILED_MISSION, FailReason.HULL_DESTROYED);
        emitEvent(HazardEvent.DISABLE_HAZARDS);
        thrusters.powerDemand = 0;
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
