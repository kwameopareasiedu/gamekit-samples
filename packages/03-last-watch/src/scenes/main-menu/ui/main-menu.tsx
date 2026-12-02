import { introScene } from "@/scenes/intro/intro-scene.tsx";
import { getResolution, loadScene } from "gamekit-engine/core/app";
import { Img } from "gamekit-engine/core/prefabs";
import { getViewport } from "gamekit-engine/core/renderer";
import { onmount, onunmount, ref, state } from "gamekit-engine/core/ui";
import { cn } from "gamekit-engine/utils/helpers";
import { Difficulty } from "@/scenes/gameplay/models/ship.ts";

enum Display {
  MAIN = "MAIN",
  DIFFICULTY = "DIFFICULTY",
}

const DIFFICULTY_DESCRIPTIONS = {
  [Difficulty.CADET]: "Ideal for learning your ship's systems",
  [Difficulty.STANDARD]: "Survival requires careful resource management and timely decisions",
  [Difficulty.REDLINE]: "Every decision could determine the fate of your crew",
};

export function MainMenu() {
  const [viewportScale, setViewportScale] = state(1);
  const [display, setDisplay] = state(Display.MAIN);
  const [difficulty, setDifficulty] = state<Difficulty | undefined>();

  onmount(() => {
    function handleResize() {
      const res = getResolution();
      const viewport = getViewport();
      setViewportScale((100 * viewport[2]) / res[0]);
    }

    window.addEventListener("resize", handleResize);
    handleResize();
  });

  function handleAnimationEnd(ev: AnimationEvent) {
    if (ev.animationName === "fade-out") {
      if (difficulty) {
        localStorage.setItem("difficulty", difficulty);
        loadScene(introScene);
      }
    }
  }

  return (
    <div
      class={cn(
        "fixed top-0 left-0 size-full opacity-0 text-lime-400",
        !difficulty ? "animate-[fade-in_1s_ease-in_forwards]" : "animate-[fade-out_1s_ease-in_forwards]",
      )}
      onanimationend={handleAnimationEnd}>
      <Img class="absolute left-0 top-0 size-full -z-2 blur-[1px]" src="images/menu-backdrop.png" />

      <div class="absolute left-0 top-0 size-full -z-1 shadow-[0_0_200px_black_inset]" />
      <div class="absolute left-0 top-0 size-full -z-1 shadow-[0_0_200px_black_inset]" />
      <div class="absolute left-0 top-0 size-full -z-1 shadow-[0_0_200px_black_inset]" />

      <div class="absolute left-0 top-0 size-full z-0 grid place-content-center perspective-distant">
        <div
          class="w-165 h-87.5 top-1/2"
          style={{ transform: `rotateX(-30deg) scale(${viewportScale}%) translateY(-40%)` }}>
          {display === Display.MAIN ? (
            <BaseMenu interactive={!difficulty} onplay={() => setDisplay(Display.DIFFICULTY)} />
          ) : display === Display.DIFFICULTY ? (
            <DifficultyMenu
              interactive={!difficulty}
              onselect={setDifficulty}
              onback={() => setDisplay(Display.MAIN)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface BaseMenuProps {
  interactive: boolean;
  onplay: () => void;
}

function BaseMenu({ interactive, onplay }: BaseMenuProps) {
  return (
    <div class="relative h-full flex flex-col items-center justify-center gap-4">
      <h1 class="text-5xl font-bold uppercase font-space-age">Last Watch</h1>

      <button class="w-full max-w-40 menu-btn" onclick={onplay} disabled={!interactive}>
        Play
      </button>

      {/*<button class="w-full max-w-40 menu-btn" onclick={() => handleAction("about")} disabled={!!action}>*/}
      {/*  About*/}
      {/*</button>*/}

      <p class="absolute bottom-0 left-0 z-0 font-mono font-bold text-[10px] px-8 py-4">Kwame Opare Asiedu</p>
      <p class="absolute bottom-0 right-0 z-0 font-mono font-bold text-[10px] px-8 py-4">GameKit 0.3.0</p>
    </div>
  );
}

interface DifficultyMenuProps {
  interactive: boolean;
  onselect: (difficulty: Difficulty) => void;
  onback: () => void;
}

function DifficultyMenu({ interactive, onselect, onback }: DifficultyMenuProps) {
  const escapeHandler = ref<((e: KeyboardEvent) => void) | null>(null);
  const [hoverDifficulty, setHoverDifficulty] = state<Difficulty | undefined>(undefined);

  const handleHover = (diff: Difficulty, entered: boolean) => {
    setHoverDifficulty(entered ? diff : undefined);
  };

  onmount(() => {
    escapeHandler.value = function (e: KeyboardEvent) {
      if (e.key === "Escape") onback();
    };

    window.addEventListener("keyup", escapeHandler.value);
  });

  onunmount(() => {
    if (escapeHandler.value) window.removeEventListener("keyup", escapeHandler.value);
  });

  return (
    <div class="h-full flex flex-col items-center justify-center gap-4">
      <h1 class="text-2xl font-bold font-mono">Select Level</h1>

      <div class="flex items-center gap-2">
        {Object.values(Difficulty).map((diff) => (
          <button
            class="w-full max-w-40 menu-btn"
            onclick={() => onselect(diff)}
            onmouseenter={() => handleHover(diff, true)}
            onmouseleave={() => handleHover(diff, false)}
            disabled={!interactive}>
            {diff}
          </button>
        ))}
      </div>

      <div class="border border-lime-400 border-dashed grid place-items-center min-h-8 px-4">
        <p class="text-center text-xs">
          {!hoverDifficulty ? (
            <span class="italic opacity-50 text-gray-300">Hover on a level for its description</span>
          ) : (
            DIFFICULTY_DESCRIPTIONS[hoverDifficulty]
          )}
        </p>
      </div>
    </div>
  );
}
