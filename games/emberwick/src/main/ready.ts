// ---- boot state: the loop and the renderer wait for the first full build ---------------------------------------------------
export let READY: boolean = false;

export function markReady(): void {
  READY = true;
}
