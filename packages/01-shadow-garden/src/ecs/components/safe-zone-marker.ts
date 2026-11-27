import { createComponentFactory } from "gamekit-engine/core/component";
import { $sprite, $transform } from "gamekit-engine/core/prefabs";

export const $safeZoneMarker = createComponentFactory({
  name: "safe-zone-marker",
  get: (args: { radius: number }) => ({ radius: args.radius }),
  deps: [$transform, $sprite],
});
