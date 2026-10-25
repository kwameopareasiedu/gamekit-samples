import { init } from "gamekit-engine/core/app";
import { introScene } from "@/scenes/intro/intro-scene.tsx";
import { openingCreditsScene } from "@/scenes/opening-credits/opening-credits-scene.tsx";

export default async function () {
  await init({
    initialScene: openingCreditsScene,
    //      createScene({
    //      id: "first-scene",
    //      assets: [{ src: "nebula.png", type: "image" }],
    //      entities: { ship },
    //      systems: [shipUpdater, backdropManager],
    //      ui: userInterface,
    //    }),
  });
}
