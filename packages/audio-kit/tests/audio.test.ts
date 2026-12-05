import { describe, expect, it, vi } from "vitest";
import {
  createMaster,
  createWhiteNoise,
  openAudioContext,
  wakeAudioContext,
} from "../src";

function fakeContext(state: AudioContextState) {
  const gain = { gain: { value: 1 }, connect: vi.fn() };
  const compressor = {
    threshold: { value: -24 },
    ratio: { value: 12 },
    connect: vi.fn(),
  };
  const ctx = {
    state,
    sampleRate: 8,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createGain: () => gain,
    createDynamicsCompressor: () => compressor,
    createBuffer: (_: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
  };
  return { ctx: ctx as unknown as AudioContext, gain, compressor, raw: ctx };
}

describe("audio kit", () => {
  it("opens no context where WebAudio is missing", () => {
    expect(openAudioContext()).toBeNull();
  });

  it("resumes a suspended context and leaves a running one", () => {
    const sleeping = fakeContext("suspended");
    wakeAudioContext(sleeping.ctx);
    expect(sleeping.raw.resume).toHaveBeenCalledOnce();
    const running = fakeContext("running");
    wakeAudioContext(running.ctx);
    expect(running.raw.resume).not.toHaveBeenCalled();
  });

  it("wires the master through the compressor to the speakers", () => {
    const { ctx, gain, compressor } = fakeContext("running");
    const master = createMaster(ctx, { gain: 0.5, threshold: -18, ratio: 3 });
    expect(master).toBe(gain);
    expect(gain.gain.value).toBe(0.5);
    expect([compressor.threshold.value, compressor.ratio.value]).toEqual([
      -18, 3,
    ]);
    expect(gain.connect).toHaveBeenCalledWith(compressor);
    expect(compressor.connect).toHaveBeenCalledWith(ctx.destination);
  });

  it("fills noise from the given source, scaled to [-1, 1)", () => {
    const { ctx } = fakeContext("running");
    const values = [0, 0.5, 1];
    let i = 0;
    const buffer = createWhiteNoise(ctx, 0.5, () => values[i++ % 3]!);
    expect(Array.from(buffer.getChannelData(0))).toEqual([-1, 0, 1, -1]);
  });
});
