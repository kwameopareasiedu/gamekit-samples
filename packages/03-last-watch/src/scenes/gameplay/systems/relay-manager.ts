import { getResolution } from "gamekit-engine/core/app";
import { addEntity } from "gamekit-engine/core/scene";
import { createSystem } from "gamekit-engine/core/system";
import { $relayStation } from "@/scenes/gameplay/models/relay.ts";
import { $sprite, $transform } from "gamekit-engine/core/prefabs";
import { createEntity } from "gamekit-engine/core/entity";

export const relayManager = createSystem({
  name: "relay-manager",
  start() {
    const res = getResolution();
    const size = [1536, 1024] as [number, number];

    addEntity(
      createEntity("relay-station", [
        $transform({ pos: [(res[0] + size[0]) * 1.25, 0], scale: [2, 2] }),
        $sprite({ src: "images/relay-station.png", layer: 4, size }),
        $relayStation(),
      ]),
    );
  },
});
