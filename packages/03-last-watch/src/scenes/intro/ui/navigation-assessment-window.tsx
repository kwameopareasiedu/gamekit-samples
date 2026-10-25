import { getAssetUrl } from "gamekit-engine/core/assets";
import { createPlayback, disposePlayback, startPlayback } from "gamekit-engine/core/audio";
import { onmount, onunmount, scopedState } from "gamekit-engine/core/ui";
import { cn } from "gamekit-engine/utils/helpers";

interface NavigationAssessmentWindowProps {
  onExit: () => void;
}

export function NavigationAssessmentWindow({ onExit }: NavigationAssessmentWindowProps) {
  const [playback, setPlayback] = scopedState(-1);
  const [playbackEnded, setPlaybackEnded] = scopedState(false);

  const handleAnimationEnd = (ev: AnimationEvent) => {
    switch (ev.animationName) {
      case "terminal-enter":
        startPlayback(playback);
        break;
      case "terminal-exit":
        onExit();
        break;
    }
  };

  onmount(() => {
    setPlayback(
      createPlayback("audio/navigation-assessment.mp3", {
        effects: [{ id: "vol", type: "gain", gain: 0.4 }],
        onend: () => setPlaybackEnded(true),
      }),
    );
  });

  onunmount(() => {
    disposePlayback(playback);
  });

  return (
    <div
      class={cn(
        "relative w-full overflow-hidden border-2 rounded border-gray-400 bg-gray-900/30",
        playbackEnded ? "animate-terminal-exit" : playback !== -1 ? "animate-terminal-enter" : "max-w-0 max-h-0",
      )}
      onanimationend={handleAnimationEnd}>
      <div class="w-full h-96 bg-[#060606]">
        <img src={getAssetUrl("starchart.svg")} class="size-full object-contain" alt="star chart" />
      </div>
    </div>
  );
}
