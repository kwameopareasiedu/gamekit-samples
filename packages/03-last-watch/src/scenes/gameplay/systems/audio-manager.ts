import {
  configurePlayback,
  createPlayback,
  disposePlayback,
  startPlayback,
  stopPlayback,
} from "gamekit-engine/core/audio";
import { beginTransition } from "gamekit-engine/core/scene";
import { createSystem } from "gamekit-engine/core/system";
import { Entity, getEntityComponent } from "gamekit-engine/core/entity";
import { $thrusters, ShipEvent } from "@/scenes/gameplay/models/ship.ts";
import { Hazard, HazardEvent } from "@/scenes/gameplay/models/hazard.ts";

export const audioManager = createSystem({
  name: "audio-manager",
  createState() {
    return {
      humPlayback: -1,
      majorWarningBeepPlayback: -1,
      minorWarningBeepPlayback: -1,
      spaceEnginePlayback: -1,
    };
  },
  start({ state }) {
    state.humPlayback = createPlayback("audio/spaceship-hum.mp3", {
      loop: true,
      autoplay: true,
      volume: 0,
      effects: [
        { id: "vol", type: "gain", gain: 0.15 },
        { id: "lp", type: "lowpass", cutoff: 100 },
      ],
    });

    state.majorWarningBeepPlayback = createPlayback("audio/major-warning-beep.mp3", {
      loop: true,
      speed: 1.25,
      effects: [
        { id: "vol", type: "gain", gain: 0.15 },
        { id: "lp", type: "lowpass", cutoff: 1200 },
      ],
    });

    state.minorWarningBeepPlayback = createPlayback("audio/minor-warning-beep.mp3", {
      loop: true,
      speed: 1.5,
      effects: [
        { id: "vol", type: "gain", gain: 0.15 },
        { id: "lp", type: "lowpass", cutoff: 1500 },
      ],
    });

    state.spaceEnginePlayback = createPlayback("audio/space-engine.mp3", {
      loop: true,
      autoplay: true,
      effects: [
        { id: "vol", type: "gain", gain: 0.25 },
        { id: "lp", type: "lowpass", cutoff: 0 },
      ],
    });

    beginTransition(3000, {
      onvalue(val) {
        configurePlayback(state.humPlayback, { volume: val });
      },
    });
  },
  react: {
    [HazardEvent.SELECT_HAZARD]: ({ data, state }) => {
      const hazard = data as Hazard;

      switch (hazard) {
        case Hazard.METEORITE_IMPACT:
        case Hazard.SOLAR_FLARE:
        case Hazard.DUST_CLOUD:
          startPlayback(state.majorWarningBeepPlayback);
          stopPlayback(state.minorWarningBeepPlayback);
          break;
        case Hazard.RADIATOR_FAULT:
          startPlayback(state.minorWarningBeepPlayback);
          break;
        case Hazard.NONE:
          stopPlayback(state.majorWarningBeepPlayback);
          stopPlayback(state.minorWarningBeepPlayback);
          break;
      }
    },
    [ShipEvent.SYSTEMS_UPDATED]: ({ data, state }) => {
      const ship = data as Entity;
      const thrusters = getEntityComponent(ship, $thrusters)!;
      const velocityRatio = thrusters.velocity / thrusters.maxVelocity;

      configurePlayback(state.spaceEnginePlayback, {
        effect: { id: "lp", type: "lowpass", cutoff: 1500 * velocityRatio },
      });
    },
  },
  dispose({ state }) {
    disposePlayback(state.humPlayback);
    disposePlayback(state.spaceEnginePlayback);
    disposePlayback(state.majorWarningBeepPlayback);
    disposePlayback(state.minorWarningBeepPlayback);
  },
});
