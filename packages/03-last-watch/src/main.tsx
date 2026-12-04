import { init } from "gamekit-engine/core/app";
import { openingCreditsScene } from "@/scenes/opening-credits/opening-credits-scene.tsx";
import { createGameplayScene } from "./scenes/gameplay/gameplay-scene";

export default async function () {
  await init({
    initialScene: createGameplayScene(),
    // initialScene: openingCreditsScene,
  });
}
