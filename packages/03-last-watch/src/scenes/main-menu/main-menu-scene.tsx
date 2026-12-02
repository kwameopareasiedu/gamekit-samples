import { createScene } from "gamekit-engine/core/scene";
import { createUI } from "gamekit-engine/core/ui";
import { MainMenu } from "@/scenes/main-menu/ui/main-menu.tsx";

export const mainMenuScene = createScene({
  name: "main-menu",
  assets: [{ src: "images/menu-backdrop.png", type: "image" }],
  entities: {},
  systems: [],
  ui: createUI({
    get() {
      return <MainMenu />;
    },
  }),
});
