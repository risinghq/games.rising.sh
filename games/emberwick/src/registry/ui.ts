import type { EmberwickUI } from "../ui/contract.js";

// The UI object every module calls into. It starts empty so that no panel imports another
// panel's module: assemble.ts fills it at boot.
export const UI = {} as EmberwickUI;
