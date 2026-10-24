import { onmount, ref, scopedState } from "gamekit-engine/core/ui";

interface TypewriterTextProps {
  delayMs?: number;
  intervalMs?: number;
  text: string;
  oncomplete?: () => void;
}

export function TypewriterText({ delayMs, intervalMs, text, oncomplete }: TypewriterTextProps) {
  const timer = ref<NodeJS.Timeout>();
  const [index, setIndex] = scopedState(0);
  const [caret, setCaret] = scopedState(true);

  onmount(() => {
    setTimeout(() => {
      timer.value = setInterval(() => {
        setIndex((idx) => {
          if ((!text || idx + 1 === text.length) && timer.value) {
            clearInterval(timer.value);

            setTimeout(() => {
              oncomplete?.();
              setCaret(false);
            }, delayMs ?? 1000);
          }

          return idx + 1;
        });
      }, intervalMs ?? 20);
    }, delayMs ?? 1000);
  });

  return (
    <p class="relative tracking-widest font-terminal-16 uppercase text-sm">
      <span class="prompt align-text-top text-xs data-[caret=false]:opacity-40" data-caret={caret}>
        &gt;
      </span>{" "}
      {text.slice(0, index)}
      {caret && <span class="caret inline-block size-3 align-text-top bg-white animate-blink" />}
    </p>
  );
}
