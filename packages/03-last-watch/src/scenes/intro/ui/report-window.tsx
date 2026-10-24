import { TypewriterText } from "@/scenes/intro/ui/typewriter-text.tsx";
import { createPlayback, disposePlayback, startPlayback } from "gamekit-engine/core/audio";
import { onmount, onunmount, scopedState } from "gamekit-engine/core/ui";
import { cn } from "gamekit-engine/utils/helpers";

interface ReportWindowProps {
  audioSrc: string;
  lines: { text: string; delayMs?: number }[];
  class?: string;
  onExit: () => void;
}

export function ReportWindow({ lines, audioSrc, class: clazz, onExit }: ReportWindowProps) {
  const [index, setIndex] = scopedState(0);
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
      createPlayback(audioSrc, {
        effects: [{ id: "vol", type: "gain", gain: 0.5 }],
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
        "relative w-full overflow-hidden border-2",
        playbackEnded ? "animate-terminal-exit" : playback !== -1 ? "animate-terminal-enter" : "max-w-0 max-h-0",
        clazz,
      )}
      onanimationend={handleAnimationEnd}>
      <div class="px-4 py-2.5 opacity-0 pointer-events-none select-none">
        {lines.map((line) => (
          <p key={line.text} class="relative tracking-widest font-terminal-16 uppercase text-sm">
            {line.text || "hello"}
          </p>
        ))}
      </div>

      <div class="absolute top-0 left-0 size-full px-4 py-2.5 font-mono">
        {lines.slice(0, index + 1).map((line, idx) => (
          <TypewriterText
            key={line.text}
            text={line.text}
            delayMs={line.delayMs}
            oncomplete={() => setIndex(idx + 1)}
          />
        ))}
      </div>
    </div>
  );
}
