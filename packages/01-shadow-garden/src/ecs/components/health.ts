import { createComponentFactory } from "gamekit-engine/core/component";

export const $health = createComponentFactory({
  name: "health",
  get: (args: { val: number }) => ({ val: args.val ?? 100 }),
});
