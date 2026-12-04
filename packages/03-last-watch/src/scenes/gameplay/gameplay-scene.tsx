import { createScene } from "gamekit-engine/core/scene";
import { shipManager } from "@/scenes/gameplay/systems/ship-manager.ts";
import {
  dustCloudManager,
  hazardScheduler,
  meteoriteManager,
  radiatorFaultManager,
  solarFlareManager,
} from "@/scenes/gameplay/systems/hazard-managers.ts";
import { backdropManager } from "@/scenes/gameplay/systems/backdrop-manager.ts";
import { gameplayUI } from "@/scenes/gameplay/ui/gameplay-ui.tsx";
import { audioManager } from "@/scenes/gameplay/systems/audio-manager.ts";
import { createShip, Difficulty, DIFFICULTY_CONFIGS } from "@/scenes/gameplay/models/ship.ts";
import { cinematicManager } from "@/scenes/gameplay/systems/cinematic-manager.ts";
import { relayManager } from "@/scenes/gameplay/systems/relay-manager.ts";
import { pauseManager } from "@/scenes/gameplay/systems/pause-manager.ts";

export function createGameplayScene() {
  const difficulty = localStorage.getItem("difficulty");
  if (!difficulty) throw new Error("no difficulty level found");

  const shipConfig = DIFFICULTY_CONFIGS[difficulty as Difficulty];

  return createScene({
    name: "gameplay",
    assets: [
      { src: "images/ship.png", type: "image" },
      { src: "images/ship-icon.png", type: "image" },
      { src: "images/ship-outline.png", type: "image" },
      { src: "images/shield.png", type: "image" },
      { src: "images/thrust.png", type: "image" },
      { src: "images/reactor.png", type: "image" },
      { src: "images/reactor-glow.png", type: "image" },
      { src: "images/nebula.png", type: "image" },
      { src: "images/meteorite.png", type: "image" },
      { src: "images/meteorite-impact.png", type: "image" },
      { src: "images/radiator-sparks.png", type: "image" },
      { src: "images/relay-station.png", type: "image" },
      { src: "images/dust-cloud.png", type: "image" },
      { src: "audio/spaceship-hum.mp3", type: "audio" },
      { src: "audio/major-warning-beep.mp3", type: "audio" },
      { src: "audio/minor-warning-beep.mp3", type: "audio" },
      { src: "audio/space-engine.mp3", type: "audio" },
    ],
    entities: {
      ship: createShip(shipConfig),
    },
    systems: [
      backdropManager,
      shipManager,
      hazardScheduler,
      meteoriteManager,
      solarFlareManager,
      radiatorFaultManager,
      dustCloudManager,
      audioManager,
      cinematicManager,
      relayManager,
      pauseManager,
    ],
    ui: gameplayUI,
  });
}
