import { createUI, effect, onmount, ref, state, updateUI } from "gamekit-engine/core/ui";
import { createGameplayScene } from "@/scenes/gameplay/gameplay-scene.tsx";
import { createPlayback, disposePlayback, startPlayback } from "gamekit-engine/core/audio";
import { cn } from "gamekit-engine/utils/helpers";
import { emitEvent, scheduleTask } from "gamekit-engine/core/scene";
import { loadScene } from "gamekit-engine/core/app";
import { Img } from "gamekit-engine/core/prefabs";

export const introUI = createUI({
  get() {
    return <DiagnosticsPanel />;
  },
});

enum Progression {
  NONE = "NONE",
  OVERVIEW = "OVERVIEW",
  CREW = "CREW",
  NAVIGATION = "NAVIGATION",
  SYSTEMS = "SYSTEMS",
  AUTHORIZE = "AUTHORIZE",
  AI_OFFLINE = "AI_OFFLINE",
}

const introUIState = { progression: Progression.NONE };

function DiagnosticsPanel() {
  const progression = introUIState.progression;
  const [fadeOut, setFadeOut] = state(false);

  const handleAnimationEnd = (ev: AnimationEvent) => {
    switch (ev.animationName) {
      case "fade-in":
        updateUI(() => (introUIState.progression = Progression.OVERVIEW));
        break;
      case "fade-out":
        loadScene(createGameplayScene());
        break;
    }
  };

  const handleSkip = () => {
    updateUI(() => {
      introUIState.progression = Progression.AI_OFFLINE;
    });
  };

  return (
    <div
      class={cn(
        "fixed -bottom-1 left-1/2 -translate-x-1/2 w-xl",
        "inline-block p-2 bg-linear-to-br from-[#587184] to-[#2d3b45] rounded overflow-hidden",
        "border border-t-[#8193a0] border-l-[#8193a0] border-r-[#35494B] border-b-[#35494B]",
        fadeOut ? "animate-[fade-out_1.5s_linear_forwards]" : "animate-[fade-in_2.5s_linear_forwards]",
      )}
      onanimationend={handleAnimationEnd}>
      <div class="relative p-2 bg-[#6c8695] rounded overflow-hidden">
        <span class="absolute size-1 top-1 left-1 rounded-full bg-gray-700" />
        <span class="absolute size-1 top-1 right-1 rounded-full bg-gray-700" />
        <span class="absolute size-1 bottom-1 left-1 rounded-full bg-gray-700" />
        <span class="absolute size-1 bottom-1 right-1 rounded-full bg-gray-700" />

        {progression !== Progression.AI_OFFLINE && (
          <button
            class="absolute bottom-4 right-4 text-lime-400 font-mono text-xs tracking-wider leading-none z-10"
            onclick={handleSkip}>
            SKIP
          </button>
        )}

        <div class="h-56 bg-gray-950 rounded overflow-hidden **:font-mono **:text-lime-400 **:font-bold **:text-shadow-[0_0_10px_currentColor] **:drop-shadow-[0_0_100px_currentColor]">
          {progression !== Progression.AI_OFFLINE && (
            <div class="grid grid-cols-4">
              {[Progression.OVERVIEW, Progression.CREW, Progression.NAVIGATION, Progression.SYSTEMS].map((name) => (
                <div
                  key={name}
                  class="group py-2 data-[active=true]:bg-lime-400 pointer-events-none select-none"
                  data-active={progression === name}>
                  <p class="text-center text-[10px] group-data-[active=true]:text-black! group-data-[active=true]:text-shadow-none!">
                    {name}
                  </p>
                </div>
              ))}
            </div>
          )}

          {progression === Progression.OVERVIEW ? (
            <Report
              key="overview"
              audioSrc="audio/esr-report.mp3"
              lines={[
                "PRIMARY COMMAND NETWORK ... DEGRADED",
                "NAVIGATION ................ OFFLINE",
                "AUTONOMOUS CONTROL ........ PARTIAL",
                "HOSTILE CONTACTS .......... NONE",
                "COMMAND OFFICER DETECTED",
              ]}
              onfinish={() => {
                updateUI(() => (introUIState.progression = Progression.CREW));
              }}
            />
          ) : progression === Progression.CREW ? (
            <Report
              key="crew"
              audioSrc="audio/medical-report.mp3"
              lines={[
                "SURVIVING CREW ............ STASIS",
                "INJURY CLASSIFICATION ..... SEVERE",
                "LIFE SUPPORT DEPENDENCY ... CRITICAL",
              ]}
              onfinish={() => {
                updateUI(() => (introUIState.progression = Progression.NAVIGATION));

                startPlayback(
                  createPlayback("audio/navigation-assessment.mp3", {
                    effects: [{ id: "vol", type: "gain", gain: 0.5 }],
                    onend: () => {
                      updateUI(() => (introUIState.progression = Progression.SYSTEMS));
                    },
                  }),
                );
              }}
            />
          ) : progression === Progression.NAVIGATION ? (
            <div class="w-full h-48 bg-black drop-shadow-none!">
              <Img src="images/starchart.svg" class="size-full object-contain drop-shadow-none!" alt="star chart" />
            </div>
          ) : progression === Progression.SYSTEMS ? (
            <Report
              key="systems"
              audioSrc="audio/system-failure-report.mp3"
              lines={[
                "AUTONOMOUS CONTROL FAILURE",
                "REACTOR REGULATION ... DISENGAGING",
                "THERMAL MANAGEMENT ... DISENGAGING",
                "POWER DISTRIBUTION ... MANUAL",
                "NAVIGATION ASSIST .... UNAVAILABLE",
                "COMMAND AUTHORIZATION REQUIRED",
              ]}
              onfinish={() => {
                updateUI(() => (introUIState.progression = Progression.AUTHORIZE));
              }}
            />
          ) : progression === Progression.AUTHORIZE ? (
            <AssumeCommandPrompt
              onfinish={() => {
                updateUI(() => (introUIState.progression = Progression.AI_OFFLINE));
              }}
            />
          ) : progression === Progression.AI_OFFLINE ? (
            <div class="**:text-center **:text-sm grid place-items-center h-full">
              <Report
                key="ai-offline"
                audioSrc="audio/command-authority-transferred.mp3"
                lines={["SHIP AI OFFLINE", "LAST WATCH", "REACH THE RELAY. PRESERVE THE CREW"]}
                onfinish={() => {
                  setFadeOut(true);
                  emitEvent("diagnostics-complete");
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface ReportProps {
  audioSrc?: string;
  lines: string[];
  onfinish: () => void;
}

function Report({ lines, audioSrc, onfinish }: ReportProps) {
  const [index, setIndex] = state(0);
  const [playback, setPlayback] = state(-1);

  const handleLineFinished = () => {
    if (index + 1 === lines.length) {
      if (!audioSrc) onfinish();
    } else setIndex(index + 1);
  };

  effect(() => {
    if (audioSrc) {
      const pbId = createPlayback(audioSrc, {
        effects: [{ id: "vol", type: "gain", gain: 0.5 }],
        onend: onfinish,
      });

      setPlayback(pbId);
      startPlayback(pbId);
    }
  }, [audioSrc]);

  effect(() => {
    return () => {
      if (playback !== -1) {
        console.log({ playback });
        disposePlayback(playback);
      }
    };
  }, [playback]);

  return (
    <div class="relative w-full **:pointer-events-none **:select-none">
      <div class="px-4 py-2.5 opacity-0">
        {lines.map((line) => (
          <p key={line} class="tracking-widest uppercase text-[10px]">
            {line || "hello"}
          </p>
        ))}
      </div>

      <div class="absolute top-0 left-0 size-full px-4 py-2.5 font-mono">
        {lines.slice(0, index + 1).map((line) => (
          <Line key={line} text={line} oncomplete={handleLineFinished} />
        ))}
      </div>
    </div>
  );
}

interface LineProps {
  text: string;
  oncomplete?: () => void;
}

function Line({ text, oncomplete }: LineProps) {
  const delayMs = 850;
  const intervalMs = 20;

  const timer = ref();
  const [index, setIndex] = state(0);
  const [caret, setCaret] = state(true);

  onmount(() => {
    setTimeout(() => {
      timer.value = setInterval(() => {
        setIndex((idx) => {
          if ((!text || idx + 1 === text.length) && timer.value) {
            clearInterval(timer.value);

            setTimeout(() => {
              oncomplete?.();
              setCaret(false);
            }, delayMs);
          }

          return idx + 1;
        });
      }, intervalMs);
    }, delayMs);
  });

  return (
    <p class="relative tracking-widest uppercase text-[10px] text-shadow-none!">
      {text.slice(0, index)}
      {caret && (
        <span class="caret inline-block size-3 align-text-top bg-white animate-blink drop-shadow-none! text-shadow-none!" />
      )}
    </p>
  );
}

interface AssumeCommandPromptProps {
  onfinish: () => void;
}

function AssumeCommandPrompt({ onfinish }: AssumeCommandPromptProps) {
  const [showPrompt, setShowPrompt] = state(false);
  const [accepted, setAccepted] = state(false);

  const handleConfirm = () => {
    setAccepted(true);
    scheduleTask(1500, onfinish);
  };

  return (
    <div class="flex flex-col items-center pb-2 text-center drop-shadow-none!">
      <Report
        lines={[
          "EMERGENCY COMMAND TRANSFER",
          "PRIMARY AUTONOMOUS SYSTEMS ARE NO LONGER CAPABLE OF MAINTAINING VESSEL OPERATIONS. MANUAL COMMAND AUTHORIZATION REQUIRED.",
        ]}
        onfinish={() => setShowPrompt(true)}
      />

      {showPrompt && (
        <button
          class="w-auto px-4 py-2 bg-black text-black uppercase text-[10px] font-mono tracking-widest disabled:hover:cursor-not-allowed!"
          onclick={handleConfirm}
          disabled={accepted}>
          {!accepted ? "ASSUME COMMAND" : "SWITCHING..."}
        </button>
      )}
    </div>
  );
}
