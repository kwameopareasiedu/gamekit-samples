import { init } from "gamekit-engine/core/app";
import { createGameplayScene } from "@/scenes/gameplay/gameplay-scene.tsx";
import { mainMenuScene } from "@/scenes/main-menu/main-menu-scene.tsx";

export default async function () {
  await init({
    initialScene: mainMenuScene,
  });
}
