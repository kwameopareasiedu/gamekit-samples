import { createSystem, DefaultSystemEvent } from "gamekit-engine/core/system";
import {
  $hazards,
  $hull,
  $radiator,
  $reactor,
  $shield,
  $thrusters,
  ShipEvent,
  ShipHazard,
} from "@/scenes/gameplay/systems/ship-manager.ts";
import { createEntity, Entity, getEntityComponent } from "gamekit-engine/core/entity";
import { debug, getTimeDelta } from "gamekit-engine/utils/helpers";
import { addEntity, beginTransition, emitEvent, removeEntity, scheduleTask } from "gamekit-engine/core/scene";
import { randFloat, vectorNorm, vectorSqrDistance } from "gamekit-engine/utils/math";
import { createComponentFactory } from "gamekit-engine/core/component";
import { $animatedSprite, $sprite, $transform } from "gamekit-engine/core/prefabs";
import { getResolution } from "gamekit-engine/core/app";
import { loadShader, setActiveShader, setShaderUniform } from "gamekit-engine/core/renderer";
import { stopTransition, Transition } from "gamekit-engine/utils/transition";
import { BACKDROP_SPEED_MULTIPLIER } from "@/scenes/gameplay/systems/backdrop-manager.ts";

const BLOOM_FRAG_SHADER = `#version 300 es
precision highp float;

in vec2 f_uv;

uniform sampler2D u_tex;
uniform vec2 u_threshold;
uniform float u_radius;
uniform float u_intensity;

out vec4 color;

void main() {
  vec4 base = texture(u_tex, f_uv);
  vec2 texel = 1.0 / vec2(textureSize(u_tex, 0));

  vec3 bloom = vec3(0.0);
  float totalWeight = 0.0;

  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      vec2 offset = vec2(float(x), float(y)) * texel * u_radius;
      vec3 sampled = texture(u_tex, f_uv + offset).rgb;

      float brightness = max(max(sampled.r, sampled.g), sampled.b);
      float threshold = smoothstep(u_threshold.x, u_threshold.y, brightness);
      float weight = exp(-float(x * x + y * y) / 4.0);

      bloom += sampled * threshold * weight;
      totalWeight += weight;
    }
  }

  bloom /= totalWeight;

  color = vec4(base.rgb + bloom * u_intensity, base.a);
}`;

const $meteorite = createComponentFactory({
  name: "meteorite",
  get: (args: { target: [number, number]; dir: [number, number]; speed: number; damage: number; lifetime: number }) =>
    args,
  deps: [$transform],
});

const $solarFlare = createComponentFactory({
  name: "solar-flare",
  get: (args: { reactorHeatMultiplier: number; shieldDischargeMultiplier: number; lifetime: number }) => args,
});

const $radiatorFault = createComponentFactory({
  name: "radiator-fault",
  get: () => ({}),
});

const $dustCloud = createComponentFactory({
  name: "dust-cloud",
  get: (args: { damage: number }) => args,
});

export const hazardScheduler = createSystem({
  name: "hazard-scheduler",
  updateIntervalMs: 20000,
  createState() {
    return {
      ship: null as Entity | null,
      solarFlareActive: false,
      dustCloudPresent: false,
    };
  },
  start() {
    loadShader("solar-bloom", BLOOM_FRAG_SHADER);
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

      const weights = { ...config.weights };

      // If radiator is already faulty, prevent another fault
      if (radiator.faulty) {
        weights.NONE += weights.RADIATOR_FAULT;
        delete (weights as Partial<typeof weights>).RADIATOR_FAULT;
      }

      // If hull is critical, reduce probability of meteorite impact
      if (hullCondition === "critical") {
        const weightReduction = weights.METEORITE_IMPACT * (1 - config.crits.hull);
        weights.METEORITE_IMPACT -= weightReduction;
        weights.NONE += weightReduction;
      }

      // If reactor is critical or dust cloud is active, reduce probability of solar flare
      if (reactorCondition === "critical" || state.dustCloudPresent) {
        const weightReduction = weights.SOLAR_FLARE * (1 - config.crits.reactor);
        weights.SOLAR_FLARE -= weightReduction;
        weights.NONE += weightReduction;
      }

      // If dust cloud is present or solar flare is active, prevent another dust cloud
      if (state.dustCloudPresent || state.solarFlareActive) {
        weights.NONE += weights.DUST_CLOUD;
        delete (weights as Partial<typeof weights>).DUST_CLOUD;
      }

      // Select a random threshold and stack up the hazard weights
      const selectThreshold = randFloat(0, 1);
      const weightEntries = Object.entries(weights);
      let hazard: ShipHazard = ShipHazard.NONE;
      let cumulativeWeight = 0;

      for (const [type, weight] of weightEntries) {
        cumulativeWeight += weight;

        // Select first hazard type which causes the cumulative to exceed the threshold
        if (cumulativeWeight >= selectThreshold) {
          debug(`${type} - ${cumulativeWeight.toFixed(2)}/${selectThreshold.toFixed(2)}`);
          hazard = type as ShipHazard;
          break;
        }
      }

      emitEvent(ShipEvent.ANNOUNCE_HAZARD, hazard);
    }
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ state, data: ship }) => {
      state.ship = ship;
    },
    [ShipEvent.MISSION_FAILED]: ({ state }) => {
      state.ship = null;
    },
    [DefaultSystemEvent.ADD_ENTITY]: ({ data, state }) => {
      const entity = data as Entity;

      if (getEntityComponent(entity, $dustCloud)) state.dustCloudPresent = true;
      if (getEntityComponent(entity, $solarFlare)) state.solarFlareActive = true;
    },
    [DefaultSystemEvent.REMOVE_ENTITY]: ({ data, state }) => {
      const entity = data as Entity;

      if (getEntityComponent(entity, $dustCloud)) state.dustCloudPresent = false;
      if (getEntityComponent(entity, $solarFlare)) state.solarFlareActive = false;
    },
  },
});

export const meteoriteManager = createSystem({
  name: "meteorite-manager",
  deps: [$meteorite],
  createState() {
    return {
      hitThreshold: 150,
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
        emitEvent(ShipEvent.ANNOUNCE_HAZARD, ShipHazard.NONE);

        const impactEntity = createEntity("meterorite-impact", [
          $transform({ pos: target }),
          $animatedSprite({
            src: "images/meteorite-impact.png",
            durationMs: 500,
            cell: [64, 64],
            size: [48, 48],
            layer: 4,
          }),
        ]);

        addEntity(impactEntity);
        scheduleTask(1500, () => removeEntity(impactEntity));
      }
    }
  },
  react: {
    [ShipEvent.ANNOUNCE_HAZARD]: ({ data }) => {
      const hazard = data as ShipHazard;

      if (hazard === ShipHazard.METEORITE_IMPACT) {
        const res = getResolution();
        const start = [randFloat(0.75, 1.25) * res[0], randFloat(-0.5, 0.5) * res[0]] as [number, number];
        const target = [randFloat(-180, 180), randFloat(-40, 40)] as [number, number];
        const dir = vectorNorm([target[0] - start[0], target[1] - start[1]]);
        const damage = randFloat(500, 1600);
        const speed = randFloat(250, 500);
        const lifetime = 10;

        addEntity(
          createEntity("meteorite", [
            $transform({ pos: start, scale: [0.1, 0.1] }),
            $sprite({ src: "images/meteorite.png", layer: 4, size: [205, 184] }),
            $meteorite({ damage, target, dir, speed, lifetime }),
          ]),
        );
      }
    },
  },
});

export const solarFlareManager = createSystem({
  name: "solar-flare-manager",
  deps: [$solarFlare],
  createState() {
    return {
      shipShieldStrength: 0,
      transition: null as Transition | null,
    };
  },
  update({ entities, state }) {
    for (const solarFlare of entities) {
      const markerComponent = getEntityComponent(solarFlare, $solarFlare)!;
      const { reactorHeatMultiplier, shieldDischargeMultiplier } = markerComponent;
      const dt = getTimeDelta();

      if (state.shipShieldStrength > 0) {
        emitEvent(ShipEvent.SET_REACTOR_HEATING_RATE_MULTIPLIER, 1);
        emitEvent(ShipEvent.SET_SHIELD_DISCHARGE_RATE_MULTIPLIER, shieldDischargeMultiplier);
      } else {
        emitEvent(ShipEvent.SET_REACTOR_HEATING_RATE_MULTIPLIER, reactorHeatMultiplier);
        emitEvent(ShipEvent.SET_SHIELD_DISCHARGE_RATE_MULTIPLIER, 1);
      }

      markerComponent.lifetime -= dt;

      if (markerComponent.lifetime <= 0) {
        removeEntity(solarFlare);
        emitEvent(ShipEvent.ANNOUNCE_HAZARD, ShipHazard.NONE);
        emitEvent(ShipEvent.SET_REACTOR_HEATING_RATE_MULTIPLIER, 1);
        emitEvent(ShipEvent.SET_SHIELD_DISCHARGE_RATE_MULTIPLIER, 1);

        if (state.transition) stopTransition(state.transition);

        state.transition = beginTransition(1000, {
          onvalue: (val) => setShaderUniform("u_intensity", "float", (1 - val) * 3),
          // onstop: () => {
          //   setActiveShader(null);
          //   state.transition = null;
          // },
        });
      }
    }
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ data: ship, state }) => {
      const shield = getEntityComponent(ship, $shield)!;
      state.shipShieldStrength = shield.strength;
    },
    [ShipEvent.ANNOUNCE_HAZARD]: ({ data, state }) => {
      const hazard = data as ShipHazard;

      if (hazard === ShipHazard.SOLAR_FLARE) {
        const lifetime = randFloat(8, 15);
        setActiveShader("solar-bloom");
        setShaderUniform("u_threshold", "vec2", 0.2, 0.8);
        setShaderUniform("u_radius", "float", 2);

        if (state.transition) stopTransition(state.transition);

        state.transition = beginTransition(1000, {
          onvalue: (val) => setShaderUniform("u_intensity", "float", val * 3),
        });

        addEntity(
          createEntity("solar-flare", [
            $transform(),
            $solarFlare({ reactorHeatMultiplier: 4, shieldDischargeMultiplier: 10.5, lifetime }),
          ]),
        );
      }
    },
  },
});

export const radiatorFaultManager = createSystem({
  name: "radiator-fault-manager",
  deps: [$radiatorFault],
  react: {
    [ShipEvent.ANNOUNCE_HAZARD]: ({ data, entities }) => {
      const hazard = data as ShipHazard;

      if (hazard === ShipHazard.RADIATOR_FAULT) {
        addEntity(createEntity("radiator-fault", [$transform(), $radiatorFault()]));
        emitEvent(ShipEvent.TOGGLE_RADIATOR_FAULT, true);
      } else {
        for (const radiatorFault of entities) {
          removeEntity(radiatorFault);
          emitEvent(ShipEvent.TOGGLE_RADIATOR_FAULT, false);
        }
      }
    },
  },
});

export const dustCloudManager = createSystem({
  name: "dust-cloud-manager",
  deps: [$dustCloud],
  createState() {
    return {
      shipVelocity: 0,
      shipVelocityRatio: 0,
    };
  },
  update({ entities, state }) {
    for (const dustCloud of entities) {
      const { pos } = getEntityComponent(dustCloud, $transform)!;
      const { size } = getEntityComponent(dustCloud, $sprite)[0];
      const { damage: maxDamage } = getEntityComponent(dustCloud, $dustCloud)!;
      const dt = getTimeDelta();

      pos[0] -= state.shipVelocity * BACKDROP_SPEED_MULTIPLIER * dt;

      if (pos[0] - size[0] / 2 < 0 && pos[0] + size[0] / 2 > 0) {
        const damage = maxDamage * Math.pow(state.shipVelocityRatio, 2) * dt;
        emitEvent(ShipEvent.APPLY_DAMAGE, damage);
      }

      if (pos[0] < -size[0]) removeEntity(dustCloud);
    }
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ data: ship, state }) => {
      const thrusters = getEntityComponent(ship, $thrusters)!;
      state.shipVelocity = thrusters.velocity;
      state.shipVelocityRatio = thrusters.velocity / thrusters.maxVelocity;
    },
    [ShipEvent.ANNOUNCE_HAZARD]: ({ data }) => {
      const hazard = data as ShipHazard;

      if (hazard === ShipHazard.DUST_CLOUD) {
        const res = getResolution();
        const originalSize = [1920, 600] as const;
        const aspectRatio = originalSize[0] / originalSize[1];
        const size = [aspectRatio * res[1], res[1]] as [number, number];
        const x = 0.5 * res[0] + 1920;

        addEntity(
          createEntity("dust-cloud", [
            $transform({ pos: [x, 0] }),
            $sprite({ src: "images/dust-cloud.png", size, layer: 5, opacity: 0.65 }),
            $dustCloud({ damage: 150 }),
          ]),
        );
      }
    },
  },
});

function categorize<const T extends [string, number]>(value: number, categories: T[]): T[0] {
  const descCategories = categories.toSorted((a, b) => b[1] - a[1]);
  for (const [label, start] of descCategories) if (value >= start) return label;
  throw new Error("invalid categories");
}
