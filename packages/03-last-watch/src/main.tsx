import { init } from "gamekit-engine/core/app";
import { introScene } from "@/scenes/intro/intro-scene.tsx";

export default async function () {
  await init({
    initialScene: introScene,
  });
}
