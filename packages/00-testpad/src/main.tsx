import { init } from "gamekit-engine/core/app";
import { createScene, pauseScene, resumeScene, sceneIsPaused } from "gamekit-engine/core/scene";
import { createSystem } from "gamekit-engine/core/system";
import { KEY_ESCAPE, keyReleased } from "gamekit-engine/core/input";
import { createUI } from "gamekit-engine/core/ui";

export default async function () {
  await init({
    initialScene: createScene({
      name: "first-scene",
      assets: [{ src: "sample.svg", type: "image" }],
      entities: {},
      systems: [
        createSystem({
          name: "pause-manager",
          updateMode: "always",
          update() {
            if (keyReleased(KEY_ESCAPE)) {
              if (!sceneIsPaused()) {
                pauseScene();
              } else resumeScene();
            }
          },
        }),
      ],
      ui: createUI({
        get() {
          return sceneIsPaused() ? (
            <div class="grid place-items-center">
              <p class="text-white">Paused</p>
            </div>
          ) : null;
        },
      }),
    }),
  });
}
