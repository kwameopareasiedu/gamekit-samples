import { createScene } from "gamekit-engine/core/scene";
import { ship, shipManager } from "@/scenes/gameplay/systems/ship-manager.ts";
import { backdropManager } from "@/scenes/gameplay/systems/backdrop-manager.ts";
import { gameplayUI } from "@/scenes/gameplay/ui";

export const gameplayScene = createScene({
  id: "gameplay",
  assets: [
    { src: "images/ship.png", type: "image" },
    { src: "images/nebula.png", type: "image" },
  ],
  entities: { ship: ship },
  systems: [backdropManager, shipManager],
  ui: gameplayUI,
});
