import { gameplayUIState } from "@/scenes/gameplay/ui/index.tsx";

const lowO2Percent = 0.15;

export function EffectsOverlay() {
  const oxygen = gameplayUIState((state) => state.oxygen);
  const o2Percent = oxygen.level / oxygen.maxLevel;
  const o2DeprivationEffectStrength = Math.max(0, (lowO2Percent - o2Percent) / lowO2Percent);

  return (
    <>
      <div
        class="fixed top-0 left-0 size-full z-50"
        style={{
          backdropFilter: `blur(${(5 * o2DeprivationEffectStrength).toFixed(2)}px) brightness(${(1 - 0.5 * o2DeprivationEffectStrength).toFixed(2)})`,
          boxShadow: `0 0 ${(200 * o2DeprivationEffectStrength).toFixed(2)}px rgba(64, 32, 32, 255) inset`,
          pointerEvents: o2DeprivationEffectStrength < 1 ? "none" : "all",
        }}
      />

      <div class="fixed top-0 left-0 w-screen h-screen z-100 animate-[fade-out_5s_1s_forwards] bg-black pointer-events-none" />
    </>
  );
}
