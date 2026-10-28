import { createScene } from "gamekit-engine/core/scene";
import { createEntity } from "gamekit-engine/core/entity";
import { audioSource, transform } from "gamekit-engine/prefabs/component";
import { introUI } from "@/scenes/intro/ui";

const humAudio = createEntity("spaceship-hum", [
  transform(),
  audioSource({
    src: "audio/spaceship-hum.mp3",
    autoPlay: true,
    loop: true,
    effects: [
      { id: "vol", type: "gain", gain: 0.15 },
      { id: "lp", type: "lowpass", cutoff: 100 },
    ],
  }),
]);

export const introScene = createScene({
  id: "intro",
  assets: [
    { src: "main-menu-backdrop.png", type: "image" },
    { src: "audio/spaceship-hum.mp3", type: "audio" },
    { src: "audio/esr-report.mp3", type: "audio" },
    { src: "audio/medical-report.mp3", type: "audio" },
    { src: "audio/navigation-assessment.mp3", type: "audio" },
    { src: "audio/system-failure-report.mp3", type: "audio" },
    { src: "audio/command-authority-transferred.mp3", type: "audio" },
  ],
  entities: { hum: humAudio },
  systems: [],
  ui: introUI,
});
