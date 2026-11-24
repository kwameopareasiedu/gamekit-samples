import { beginTransition, createScene } from "gamekit-engine/core/scene";
import { createEntity, getEntityComponent } from "gamekit-engine/core/entity";
import { $audioSource, $transform } from "gamekit-engine/prefabs/component";
import { createSystem } from "gamekit-engine/core/system";
import { getTransitionState, getTransitionValue, Transition } from "gamekit-engine/utils/transition";
import { introUI } from "@/scenes/intro/ui/intro-ui.tsx";
import { configurePlayback } from "gamekit-engine/core/audio";

const humAudio = createEntity("spaceship-hum", [
  $transform(),
  $audioSource({
    src: "audio/spaceship-hum.mp3",
    autoplay: true,
    loop: true,
    effects: [
      { id: "vol", type: "gain", gain: 0.15 },
      { id: "lp", type: "lowpass", cutoff: 100 },
    ],
  }),
]);

export const introScene = createScene({
  name: "intro",
  assets: [
    { src: "images/menu-backdrop.png", type: "image" },
    { src: "audio/spaceship-hum.mp3", type: "audio" },
    { src: "audio/esr-report.mp3", type: "audio" },
    { src: "audio/medical-report.mp3", type: "audio" },
    { src: "audio/navigation-assessment.mp3", type: "audio" },
    { src: "audio/system-failure-report.mp3", type: "audio" },
    { src: "audio/command-authority-transferred.mp3", type: "audio" },
  ],
  entities: { hum: humAudio },
  systems: [
    createSystem({
      name: "hum-fadeout",
      createState() {
        return {
          audioFadeIn: beginTransition(3000),
          audioFadeOut: null as Transition | null,
        };
      },
      start() {
        const { playback } = getEntityComponent(humAudio, $audioSource)!;
        if (playback !== -1) configurePlayback(playback, { volume: 0 });
      },
      update({ state }) {
        const { playback } = getEntityComponent(humAudio, $audioSource)!;

        if (getTransitionState(state.audioFadeIn) !== "stopped") {
          const val = getTransitionValue(state.audioFadeIn);
          if (playback !== -1) configurePlayback(playback, { volume: val });
        } else if (state.audioFadeOut) {
          const val = getTransitionValue(state.audioFadeOut);
          if (playback !== -1) configurePlayback(playback, { volume: 1 - val });
        }
      },
      react: {
        "diagnostics-complete": ({ state }) => {
          state.audioFadeOut = beginTransition(1500);
        },
      },
    }),
  ],
  ui: introUI,
});
