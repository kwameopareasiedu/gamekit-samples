import { cn } from "gamekit-engine/utils/helpers";
import { uiState } from "@/scenes/gameplay/ui/ui-state.ts";
import { SVG } from "gamekit-engine/prefabs/ui";

interface ControlPanelProps {
  class?: string;
}

export function ControlPanel({ class: clazz }: ControlPanelProps) {
  const { ship } = uiState((state) => state);
  const reactorOverheat = ship.reactor.heat > ship.reactor.heatTolerance;
  const reactorDamage = ship.reactor.heat > 0.925 * ship.reactor.maxHeat;
  const radiatorLowPower = ship.radiator.currentPower < 0.75 * ship.radiator.powerDemand;
  const radiatorFault = ship.radiator.fault;
  const shieldLowPower = ship.shield.charging && ship.shield.currentPower < 0.05 * ship.shield.maxPower;
  const shieldLowStrength = ship.shield.strength / ship.shield.maxStrength < 0.35;
  const lifeSupportLowPower =
    ship.lifeSupport.enabled && ship.lifeSupport.currentPower < 0.4 * ship.lifeSupport.maxPower;
  const lifeSupportLowOxygen = ship.lifeSupport.currentO2Level / ship.lifeSupport.maxO2Level < 0.25;
  const thrustersLowPower = ship.thrusters.currentPower < 0.75 * ship.thrusters.powerDemand;

  return (
    <div
      class={cn(
        "inline-block p-2 bg-linear-to-br from-[#66869D] to-[#66869D] rounded overflow-hidden",
        "border border-t-[#BAD4E6] border-l-[#BAD4E6] border-r-[#35494B] border-b-[#35494B]",
        clazz,
      )}>
      {/*<div class="p-2 border border-[#3C5366] rounded overflow-hidden flex items-center gap-2">*/}
      <div class="relative p-2 bg-[#98B9CC] rounded overflow-hidden flex items-center">
        <span class="absolute size-1 top-1 left-1 rounded-full bg-gray-700" />
        <span class="absolute size-1 top-1 right-1 rounded-full bg-gray-700" />
        <span class="absolute size-1 bottom-1 left-1 rounded-full bg-gray-700" />
        <span class="absolute size-1 bottom-1 right-1 rounded-full bg-gray-700" />

        <div class="p-2 bg-gray-950 rounded-md overflow-hidden space-y-1">
          <div class="flex items-center gap-2 font-mono">
            <p class="w-20 text-[10px] leading-[initial] font-bold text-lime-400">REACTOR</p>
            <Meter
              class="**:bg-lime-400"
              target={ship.reactor.powerDemand}
              current={ship.reactor.outputPower}
              max={ship.reactor.maxPower}
            />
            <Warning icon="overheat.svg" class="text-yellow-500" enabled={reactorOverheat} />
            <Warning icon="hazard.svg" class="text-red-500" enabled={reactorDamage} />
          </div>

          <div class="flex items-center gap-2 font-mono">
            <p class="w-20 text-[10px] leading-[initial] font-bold text-blue-400">RADIATOR</p>
            <Meter
              class="**:bg-blue-400"
              target={ship.radiator.powerDemand}
              current={ship.radiator.currentPower}
              max={ship.radiator.maxPower}
            />
            <Warning icon="voltage.svg" class="text-yellow-500" enabled={radiatorLowPower} />
            <Warning icon="danger.svg" class="text-red-500" enabled={radiatorFault} />
          </div>

          <div class="flex items-center gap-2 font-mono">
            <p class="w-20 text-[10px] leading-[initial] font-bold text-cyan-400">SHIELD</p>
            <Meter
              class="**:bg-cyan-400"
              target={ship.shield.charging ? ship.shield.maxPower : 0}
              current={ship.shield.currentPower}
              max={ship.shield.maxPower}
            />
            <Warning icon="voltage.svg" class="text-yellow-500" enabled={shieldLowPower} />
            <Warning icon="shield.svg" class="text-red-500" enabled={shieldLowStrength} />
          </div>

          <div class="flex items-center gap-2 font-mono">
            <p class="w-20 text-[10px] leading-[initial] font-bold text-yellow-400">LIFE SUPPORT</p>
            <Meter
              class="**:bg-yellow-400"
              target={ship.lifeSupport.enabled ? ship.lifeSupport.maxPower : 0}
              current={ship.lifeSupport.currentPower}
              max={ship.lifeSupport.maxPower}
            />
            <Warning icon="voltage.svg" class="text-yellow-500" enabled={lifeSupportLowPower} />
            <Warning icon="oxygen.svg" class="text-red-500" enabled={lifeSupportLowOxygen} />
          </div>

          <div class="flex items-center gap-2 font-mono">
            <p class="w-20 text-[10px] leading-[initial] font-bold text-pink-400">THRUSTERS</p>
            <Meter
              class="**:bg-pink-400"
              target={ship.thrusters.powerDemand}
              current={ship.thrusters.currentPower}
              max={ship.thrusters.maxPower}
            />{" "}
            <Warning icon="voltage.svg" class="text-yellow-500" enabled={thrustersLowPower} />
          </div>
        </div>
      </div>
      {/*</div>*/}
    </div>
  );
}

interface MeterProps {
  class?: string;
  target: number;
  current: number;
  max: number;
}

function Meter({ class: clazz, target, current, max }: MeterProps) {
  const currentPercent = (100 * current) / max;
  const targetPercent = (100 * target) / max;

  return (
    <div class={cn("relative w-32 h-1.5 overflow-hidden **:block", clazz)}>
      <span class="size-full opacity-15" />
      <span class="absolute top-0 left-0 bottom-0" style={{ width: `${currentPercent}%` }} />
      <span class="absolute top-0 bottom-0 w-0.5 h-full z-1 -translate-x-1/2" style={{ left: `${targetPercent}%` }} />
    </div>
  );
}

interface WarningProps {
  icon: string;
  enabled?: boolean;
  class?: string;
}

function Warning({ icon, enabled, class: clazz }: WarningProps) {
  return (
    <SVG
      path={icon}
      class={cn("size-3 grayscale opacity-15", clazz, enabled && "[--animation-duration:5s] animate-blink")}
    />
  );
}
