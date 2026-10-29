import { createScene } from "gamekit-engine/core/scene";
import { createShip, shipManager } from "@/scenes/gameplay/systems/ship-manager.ts";
import { backdropManager } from "@/scenes/gameplay/systems/backdrop-manager.ts";
import { gameplayUI } from "@/scenes/gameplay/ui";

const shipConfigs = {
  cadet: {
    reactor: { maxHeatingRate: 500, heatTolerance: 3500, maxHeat: 10000 },
    radiator: { maxCoolingRate: 350 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 4000 },
    oxygen: {},
  },
  standard: {
    reactor: { maxHeatingRate: 550, heatTolerance: 2500, maxHeat: 8000 },
    radiator: { maxCoolingRate: 300 },
    thrusters: { maxVelocity: 0.8 },
    shield: { initialStrength: 3000 },
    oxygen: {},
  },
  redline: {
    reactor: { maxHeatingRate: 700, heatTolerance: 2000, maxHeat: 8000 },
    radiator: { maxCoolingRate: 200 },
    thrusters: { maxVelocity: 1.1 },
    shield: { initialStrength: 2000 },
    oxygen: {},
  },
} as const;

export const gameplayScene = createScene({
  id: "gameplay",
  assets: [
    { src: "images/ship.png", type: "image" },
    { src: "images/nebula.png", type: "image" },
  ],
  entities: { ship: createShip(shipConfigs.standard) },
  systems: [backdropManager, shipManager],
  ui: gameplayUI,
});
