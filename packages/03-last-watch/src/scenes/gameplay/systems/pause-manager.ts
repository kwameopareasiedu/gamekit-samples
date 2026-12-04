import { createSystem } from "gamekit-engine/core/system";
import { KEY_ESCAPE, keyReleased } from "gamekit-engine/core/input";
import { pauseScene, resumeScene, sceneIsPaused } from "gamekit-engine/core/scene";

export const pauseManager = createSystem({
  name: "pause-manager",
  updateMode: "always",
  update() {
    if (keyReleased(KEY_ESCAPE)) {
      if (!sceneIsPaused()) {
        pauseScene();
      } else resumeScene();
    }
  },
});
