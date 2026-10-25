import { init } from "gamekit-engine/core/app";
import { gameplayScene } from "@/scenes/gameplay/gameplay-scene.tsx";

export default async function () {
  await init({
    initialScene: gameplayScene,
    //      createScene({
    //      id: "first-scene",
    //      assets: [{ src: "nebula.png", type: "image" }],
    //      entities: { ship },
    //      systems: [shipUpdater, backdropManager],
    //      ui: userInterface,
    //    }),
  });
}
