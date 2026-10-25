import { createScene } from "gamekit-engine/core/scene";
import { createUI, sharedState } from "gamekit-engine/core/ui";
import { ReportWindow } from "@/scenes/intro/ui/report-window.tsx";
import { AssumeCommandWindow } from "@/scenes/intro/ui/assume-command-window.tsx";
import { createEntity } from "gamekit-engine/core/entity";
import { audioSource, transform } from "gamekit-engine/prefabs/component";
import { createPlayback, startPlayback } from "gamekit-engine/core/audio";
import { NavigationAssessmentWindow } from "@/scenes/intro/ui/navigation-assessment-window.tsx";

enum Progression {
  SYSTEM_RECOVERY_REPORT,
  MEDICAL_REPORT,
  NAVIGATION_REPORT,
  SYSTEMS_FAILURE_REPORT,
  MANUAL_CONTROL_PROMPT,
  FINAL_REMARKS,
}

const uistore = sharedState("intro-scene", () => ({
  progression: Progression.SYSTEM_RECOVERY_REPORT,
}));

const humAudio = createEntity("spaceship-hum", [
  transform(),
  audioSource({
    src: "audio/spaceship-hum.mp3",
    autoPlay: true,
    loop: true,
    effects: [
      { id: "vol", type: "gain", gain: 0.15 },
      { id: "lp", type: "lowpass", cutoff: 100 },
    ],
  }),
]);

export const introScene = createScene({
  id: "intro",
  assets: [
    { src: "main-menu-backdrop.png", type: "image" },
    { src: "audio/spaceship-hum.mp3", type: "audio" },
    { src: "audio/esr-report.mp3", type: "audio" },
    { src: "audio/medical-report.mp3", type: "audio" },
    { src: "audio/navigation-assessment.mp3", type: "audio" },
    { src: "audio/system-failure-report.mp3", type: "audio" },
    { src: "audio/command-authority-transferred.mp3", type: "audio" },
  ],
  entities: {
    hum: humAudio,
  },
  systems: [],
  ui: createUI({
    get() {
      const progression = uistore((store) => store.progression);

      const handleCommandAssumed = () => {
        uistore.update((state) => (state.progression = Progression.FINAL_REMARKS));
        startPlayback(
          createPlayback("audio/command-authority-transferred.mp3", {
            effects: [{ id: "vol", type: "gain", gain: 0.5 }],
          }),
        );
      };

      return (
        <div class="absolute size-full grid place-items-center text-white">
          {progression === Progression.SYSTEM_RECOVERY_REPORT ? (
            <ReportWindow
              key="recovery"
              audioSrc="audio/esr-report.mp3"
              class="border-lime-400 bg-lime-900/30 text-lime-400"
              lines={[
                { text: "EMERGENCY SYSTEM RECOVERY", delayMs: 2000 },
                { text: "PRIMARY COMMAND NETWORK ... DEGRADED", delayMs: 500 },
                { text: "NAVIGATION ................ OFFLINE", delayMs: 500 },
                { text: "AUTONOMOUS CONTROL ........ PARTIAL", delayMs: 500 },
                { text: "HOSTILE CONTACTS .......... NONE", delayMs: 500 },
                { text: "", delayMs: 500 },
                { text: "COMMAND OFFICER DETECTED", delayMs: 500 },
              ]}
              onExit={() => {
                uistore.update((state) => (state.progression = Progression.MEDICAL_REPORT));
              }}
            />
          ) : progression === Progression.MEDICAL_REPORT ? (
            <ReportWindow
              key="medical"
              audioSrc="audio/medical-report.mp3"
              class="border-orange-400 bg-orange-900/30 text-orange-400"
              lines={[
                { text: "MEDICAL SYSTEM STATUS", delayMs: 3000 },
                { text: "SURVIVING CREW ............ STASIS", delayMs: 1500 },
                { text: "INJURY CLASSIFICATION ..... SEVERE", delayMs: 1500 },
                { text: "LIFE SUPPORT DEPENDENCY ... CRITICAL", delayMs: 1500 },
              ]}
              onExit={() => {
                uistore.update((state) => (state.progression = Progression.NAVIGATION_REPORT));
              }}
            />
          ) : progression === Progression.NAVIGATION_REPORT ? (
            <NavigationAssessmentWindow
              key="navigation"
              onExit={() => {
                uistore.update((state) => (state.progression = Progression.SYSTEMS_FAILURE_REPORT));
              }}
            />
          ) : progression === Progression.SYSTEMS_FAILURE_REPORT ? (
            <ReportWindow
              key="failure"
              audioSrc="audio/system-failure-report.mp3"
              class="border-red-400 bg-red-900/30 text-red-400"
              lines={[
                { text: "AUTONOMOUS CONTROL FAILURE", delayMs: 2000 },
                { text: "REACTOR REGULATION ... DISENGAGING", delayMs: 750 },
                { text: "THERMAL MANAGEMENT ... DISENGAGING", delayMs: 750 },
                { text: "POWER DISTRIBUTION ... MANUAL", delayMs: 750 },
                { text: "NAVIGATION ASSIST .... UNAVAILABLE", delayMs: 750 },
                { text: "", delayMs: 500 },
                { text: "COMMAND AUTHORIZATION REQUIRED", delayMs: 750 },
              ]}
              onExit={() => {
                uistore.update((draft) => (draft.progression = Progression.MANUAL_CONTROL_PROMPT));
              }}
            />
          ) : progression === Progression.MANUAL_CONTROL_PROMPT ? (
            <AssumeCommandWindow key="manual-control" oncomplete={handleCommandAssumed} />
          ) : null}

          {progression <= Progression.SYSTEMS_FAILURE_REPORT && (
            <button
              class="absolute bottom-8 bg-white px-4 py-1.5 rounded-lg font-bold text-black font-terminal-16 uppercase"
              onclick={() => {
                uistore.update((state) => {
                  state.progression = Progression.MANUAL_CONTROL_PROMPT;
                });
              }}>
              Skip
            </button>
          )}
        </div>
      );
    },
  }),
});
