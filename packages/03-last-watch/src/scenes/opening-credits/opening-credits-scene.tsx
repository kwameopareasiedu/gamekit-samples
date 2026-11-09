import { loadScene } from "gamekit-engine/core/app";
import { createScene } from "gamekit-engine/core/scene";
import { createUI } from "gamekit-engine/core/ui";
import { mainMenuScene } from "@/scenes/main-menu/main-menu-scene.tsx";

export const openingCreditsScene = createScene({
  name: "opening-credits",
  entities: {},
  systems: [],
  ui: createUI({
    get() {
      function handleAnimationEnd(ev: AnimationEvent) {
        if (ev.animationName === "fade-in-out") {
          loadScene(mainMenuScene);
        }
      }

      return (
        <div class="fixed top-0 left-0 size-full grid place-items-center">
          <h1
            class="text-lg font-thin uppercase text-white animate-[fade-in-out_4s_ease-in-out_forwards]"
            onanimationend={handleAnimationEnd}>
            A <span class="font-bold">GameKit</span> original
          </h1>
        </div>
      );
    },
  }),
});
