import { getResolution, loadScene } from "gamekit-engine/core/app";
import { createScene } from "gamekit-engine/core/scene";
import { createUI, onmount, state } from "gamekit-engine/core/ui";
import { cn } from "gamekit-engine/utils/helpers";
import { introScene } from "@/scenes/intro/intro-scene.tsx";
import { Img } from "gamekit-engine/core/prefabs";
import { getViewport } from "gamekit-engine/core/renderer";

export const mainMenuScene = createScene({
  name: "main-menu",
  assets: [{ src: "images/menu-backdrop.png", type: "image" }],
  entities: {},
  systems: [],
  ui: createUI({
    get() {
      return <MainMenu />;
    },
  }),
});

function MainMenu() {
  const [action, setAction] = state("");
  const [viewportScale, setViewportScale] = state(1);

  onmount(() => {
    function handleResize() {
      const res = getResolution();
      const viewport = getViewport();
      setViewportScale((100 * viewport[2]) / res[0]);
    }

    window.addEventListener("resize", handleResize);
    handleResize();
  });

  function handleAction(userAction: string) {
    setAction(userAction);
  }

  function handleAnimationEnd(ev: AnimationEvent) {
    if (ev.animationName === "fade-out") {
      switch (action) {
        case "play":
          loadScene(introScene);
          break;
        // TODO: Rest of menu items
      }
    }
  }

  return (
    <div
      class={cn(
        "fixed top-0 left-0 size-full opacity-0 text-lime-400",
        !action ? "animate-[fade-in_1s_ease-in_forwards]" : "animate-[fade-out_1s_ease-in_forwards]",
      )}
      onanimationend={handleAnimationEnd}>
      <Img class="absolute left-0 top-0 size-full -z-2 blur-[1px]" src="images/menu-backdrop.png" />

      <div class="absolute left-0 top-0 size-full -z-1 shadow-[0_0_200px_black_inset]" />
      <div class="absolute left-0 top-0 size-full -z-1 shadow-[0_0_200px_black_inset]" />
      <div class="absolute left-0 top-0 size-full -z-1 shadow-[0_0_200px_black_inset]" />

      <div class="absolute left-0 top-0 size-full z-0 grid place-content-center perspective-distant">
        <div
          class="w-165 h-87.5 flex flex-col items-center justify-center gap-4 top-1/2"
          style={{ transform: `rotateX(-30deg) scale(${viewportScale}%) translateY(-40%)` }}>
          <h1 class="text-5xl font-bold uppercase font-space-age">Last Watch</h1>

          <button class="w-full max-w-40 menu-btn" onclick={() => handleAction("play")} disabled={!!action}>
            Play
          </button>

          {/*<button class="w-full max-w-40 menu-btn" onclick={() => handleAction("about")} disabled={!!action}>*/}
          {/*  About*/}
          {/*</button>*/}

          <p class="absolute bottom-0 left-0 z-0 font-mono font-bold text-[10px] px-8 py-4">Kwame Opare Asiedu</p>
          <p class="absolute bottom-0 right-0 z-0 font-mono font-bold text-[10px] px-8 py-4">GameKit 0.3.0</p>
        </div>
      </div>
    </div>
  );
}
