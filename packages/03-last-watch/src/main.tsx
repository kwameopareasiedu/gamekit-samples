import { init } from "gamekit-engine/core/app";
import { createGameplayScene } from "@/scenes/gameplay/gameplay-scene.tsx";

export default async function () {
  await init({
    initialScene: createGameplayScene(),
  });
}
