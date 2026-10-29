import { gameplayUIState } from "@/scenes/gameplay/ui/index.tsx";

const lowO2Percent = 0.15;

export function EffectsOverlay() {
  const oxygen = gameplayUIState((state) => state.oxygen);
  const o2Percent = oxygen.level / oxygen.maxLevel;
  const effectStrength = Math.max(0, (lowO2Percent - o2Percent) / lowO2Percent);

  return (
    <div
      class="fixed top-0 left-0 size-full z-50"
      style={{
        backdropFilter: `blur(${(5 * effectStrength).toFixed(2)}px) brightness(${(1 - 0.5 * effectStrength).toFixed(2)})`,
        boxShadow: `0 0 ${(200 * effectStrength).toFixed(2)}px rgba(64, 32, 32, 255) inset`,
        pointerEvents: effectStrength < 1 ? "none" : "all",
      }}
    />
  );
}
