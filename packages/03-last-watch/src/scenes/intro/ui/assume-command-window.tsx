import { scheduleTask } from "gamekit-engine/core/scene";
import { scopedState } from "gamekit-engine/core/ui";
import { SVG } from "gamekit-engine/prefabs/ui";

interface AssumeCommandWindowProps {
  oncomplete: () => void;
}

export function AssumeCommandWindow({ oncomplete }: AssumeCommandWindowProps) {
  const [confirmed, setConfirmed] = scopedState(false);

  const handleConfirm = () => {
    setConfirmed(true);
    scheduleTask(1500, oncomplete);
  };

  return (
    <div class="w-md border-2 border-slate-700 bg-slate-400/20 rounded overflow-hidden font-terminal-16">
      <div class="p-4 space-y-4">
        <h3 class="text-md font-bold text-yellow-400 flex items-center justify-center gap-2">
          <SVG path="shield.svg" class="size-5" />
          <span>EMERGENCY COMMAND TRANSFER</span>
        </h3>

        <p class="text-sm">Primary autonomous systems are no longer capable of maintaining vessel operations.</p>

        <div class="space-y-4">
          <button
            class="w-full px-4 py-2 rounded-full bg-gray-200 text-black uppercase hover:bg-gray-500 disabled:opacity-25"
            onclick={handleConfirm}
            disabled={confirmed}>
            {!confirmed ? "Assume Command" : "SWITCHING..."}
          </button>
        </div>
      </div>
    </div>
  );
}
