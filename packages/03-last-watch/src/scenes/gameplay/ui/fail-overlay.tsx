import { cn } from "gamekit-engine/utils/helpers";
import { loadScene } from "gamekit-engine/core/app";
import { createGameplayScene } from "@/scenes/gameplay/gameplay-scene.tsx";
import { gameplayUI } from "@/scenes/gameplay/ui/gameplay-ui.tsx";
import { FailReason } from "@/scenes/gameplay/models/ship.ts";
import { mainMenuScene } from "@/scenes/main-menu/main-menu-scene.tsx";

export function FailOverlay() {
  const [failReasonLabel, failReasonDescription] = (() => {
    if (!gameplayUI.state.failReason) return [null, null];

    switch (gameplayUI.state.failReason) {
      case FailReason.OXYGEN_DEPLETED:
        return [
          "CREW OXYGEN DEPLETED",
          "Oxygen reserves exhausted. Breathable atmosphere can no longer be maintained. Completed loss of crew in cryostasis.",
        ];
      case FailReason.HULL_DESTROYED:
        return [
          "CATASTROPHIC HULL FAILURE",
          "Catastrophic structural failure sustained. Vessel integrity has been completely lost. No viable structure remains.",
        ];
    }
  })();

  const handleReplay = () => {
    loadScene(createGameplayScene());
  };

  const handleQuitToMenu = () => {
    loadScene(mainMenuScene);
  };

  return !gameplayUI.state.failReason ? null : (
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

          <div class="p-4 bg-gray-950 rounded space-y-2 overflow-hidden **:font-mono **:text-rose-400 **:text-shadow-[0_0_10px_currentColor] **:drop-shadow-[0_0_100px_currentColor]">
            <h1 class="text-center font-bold text-4xl uppercase">Mission Failed</h1>

            <div class="h-0.5 bg-linear-to-r from-transparent via-rose-400 to-transparent" />

            <h3 class="text-center text-xl font-semibold uppercase">{failReasonLabel}</h3>

            <p class="text-center leading-tight text-sm font-thin">{failReasonDescription}</p>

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
