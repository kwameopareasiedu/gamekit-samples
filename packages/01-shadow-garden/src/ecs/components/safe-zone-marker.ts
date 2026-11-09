import { createComponentFactory } from "gamekit-engine/core/component";
import { $sprite, $transform } from "gamekit-engine/prefabs/component";

export const $safeZoneMarker = createComponentFactory({
  name: "safe-zone-marker",
  get: (args: { radius: number }) => ({ radius: args.radius }),
  deps: [$transform, $sprite],
});
