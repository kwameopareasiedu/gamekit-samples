import { cn } from "gamekit-engine/utils/helpers";
import { loadScene } from "gamekit-engine/core/app";
import { createGameplayScene } from "@/scenes/gameplay/gameplay-scene.tsx";
import { gameplayUI } from "@/scenes/gameplay/ui/gameplay-ui.tsx";
import { mainMenuScene } from "@/scenes/main-menu/main-menu-scene.tsx";

export function SuccessOverlay() {
  if (!gameplayUI.state.missionSuccess) return null;

  const handleReplay = () => {
    loadScene(createGameplayScene());
  };

  const handleQuitToMenu = () => {
    loadScene(mainMenuScene);
  };

  return (
    <>
      <div class="fixed top-0 left-0 size-full z-100 backdrop-blur-sm" />

      <div
        class={cn(
          "fixed top-1/2 left-1/2 -translate-1/2 w-xl z-101 p-2 bg-linear-to-br from-[#587184] to-[#2d3b45] rounded",
          "border border-t-[#8193a0] border-l-[#8193a0] border-r-[#35494B] border-b-[#35494B]",
        )}>
        <div class="relative p-2 bg-[#6c8695] rounded overflow-hidden">
          <span class="absolute size-1 top-1 left-1 rounded-full bg-gray-700" />
          <span class="absolute size-1 top-1 right-1 rounded-full bg-gray-700" />
          <span class="absolute size-1 bottom-1 left-1 rounded-full bg-gray-700" />
          <span class="absolute size-1 bottom-1 right-1 rounded-full bg-gray-700" />

          <div class="p-4 bg-gray-950 rounded space-y-2 overflow-hidden **:font-mono **:text-lime-400 **:text-shadow-[0_0_10px_currentColor] **:drop-shadow-[0_0_100px_currentColor]">
            <h1 class="text-center font-bold text-4xl uppercase">Mission Complete</h1>

            <div class="h-0.5 bg-linear-to-r from-transparent via-lime-400 to-transparent" />

            <p class="text-center leading-tight text-sm font-thin">
              Relay Station 7 reached. Emergency assistance is now available. Vessel and crew recovery operations may
              commence. Your command duties are complete, Captain!
            </p>

            <div class="flex items-center justify-center gap-2 mt-4">
              <button
                class="block px-6 py-2.5 bg-black font-bold uppercase font-mono tracking-widest"
                onclick={handleReplay}>
                REPLAY
              </button>

              <button
                class="block px-6 py-2.5 bg-black font-bold uppercase font-mono tracking-widest"
                onclick={handleQuitToMenu}>
                MAIN MENU
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
