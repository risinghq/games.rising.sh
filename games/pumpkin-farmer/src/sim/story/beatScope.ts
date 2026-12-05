// Which beat's run() is executing: its dialogue is an intro (holds the clock, replayable).
let inBeat: string | null = null;
export const currentBeat = () => inBeat;
export function setInBeat(id: string | null) {
  inBeat = id;
}
