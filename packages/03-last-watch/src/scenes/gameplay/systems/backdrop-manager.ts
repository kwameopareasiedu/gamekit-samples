import { createComponentFactory } from "gamekit-engine/core/component";
import { createEntity, getEntityComponent } from "gamekit-engine/core/entity";
import { addEntity } from "gamekit-engine/core/scene";
import { createSystem } from "gamekit-engine/core/system";
import { $sprite, $transform } from "gamekit-engine/prefabs/component";
import { getTimeDelta } from "gamekit-engine/utils/helpers";
import { $thrusters, ShipEvent } from "@/scenes/gameplay/systems/ship-manager.ts";

const TILE_SIZE = 1536;
const TILE_LENGTH_X = 3;
const TILE_LENGTH_Y = 2;
export const BACKDROP_SPEED_MULTIPLIER = 150;

const $marker = createComponentFactory({
  name: "backdrop-marker",
  get: () => ({}),
});

export const backdropManager = createSystem({
  name: "backdrop-manager",
  deps: [$marker],
  createState() {
    return {
      speed: 0,
    };
  },
  start() {
    for (let x = -TILE_LENGTH_X; x < TILE_LENGTH_X; x++) {
      for (let y = -TILE_LENGTH_Y; y < TILE_LENGTH_Y; y++) {
        addEntity(createBackdropEntity(x * TILE_SIZE, y * TILE_SIZE));
      }
    }
  },
  update({ state, entities }) {
    const dt = getTimeDelta();

    for (const backdrop of entities) {
      const tx = getEntityComponent(backdrop, $transform)!;

      tx.pos[0] -= state.speed * BACKDROP_SPEED_MULTIPLIER * dt;

      if (tx.pos[0] < -TILE_LENGTH_X * TILE_SIZE) {
        tx.pos[0] += 2 * TILE_LENGTH_X * TILE_SIZE;
      }
    }
  },
  react: {
    [ShipEvent.SYSTEMS_UPDATED]: ({ state, data: ship }) => {
      const thrusters = getEntityComponent(ship, $thrusters)!;
      state.speed = thrusters.velocity;
    },
  },
});

function createBackdropEntity(x: number, y: number) {
  return createEntity("backdrop", [
    $transform({ pos: [x, y] }),
    $sprite({ src: "images/nebula.png", size: [TILE_SIZE, TILE_SIZE] }),
    $marker(),
  ]);
}
