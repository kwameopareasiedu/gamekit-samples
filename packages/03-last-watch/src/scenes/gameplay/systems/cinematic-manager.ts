import { createSystem } from "gamekit-engine/core/system";
import { ShipEvent } from "@/scenes/gameplay/models/ship.ts";
import { beginTransition } from "gamekit-engine/core/scene";
import { EASE_IN_OUT_CUBIC } from "gamekit-engine/utils/transition";
import { zoomCamera, focusCamera } from "gamekit-engine/core/camera";
import { getResolution } from "gamekit-engine/core/app";

export const cinematicManager = createSystem({
  name: "cinematic-manager",
  react: {
    [ShipEvent.APPROACHING_RELAY]: () => {
      const res = getResolution();

      beginTransition(10000, {
        curve: EASE_IN_OUT_CUBIC,
        onvalue(val) {
          const cameraZoom = 1 - 0.75 * val;
          focusCamera(res[0] * val, 0);
          zoomCamera(cameraZoom);
        },
      });
    },
  },
});
