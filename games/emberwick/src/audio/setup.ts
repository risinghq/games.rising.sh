import { RulesAudio, RulesAudioBed, RulesVolumeKey } from ".//index.js";

export const AUDIO_SETUP = {
  init(this: RulesAudio): void {
    if (this.context) {
      if (this.context.state === "suspended") void this.context.resume();
      return;
    }

    const AudioContextConstructor: typeof AudioContext | undefined =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return;

    const context = (this.context = new AudioContextConstructor());
    this.masterGain = context.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume.master;

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 3;
    this.masterGain.connect(compressor);
    compressor.connect(context.destination);

    this.musicGain = createAudioBus(
      context,
      this.masterGain,
      this.volume.music * 0.42,
    );
    this.effectsGain = createAudioBus(
      context,
      this.masterGain,
      this.volume.sfx * 0.7,
    );
    this.ambienceGain = createAudioBus(
      context,
      this.masterGain,
      this.volume.amb * 0.5,
    );
    this.echoDelay = createAudioEcho(context, this.masterGain);
    this.noiseBuffer = createAudioNoiseBuffer(context);
    this.ambienceBeds = createAudioAmbienceBeds(
      context,
      this.noiseBuffer,
      this.ambienceGain,
    );

    this.enabled = true;
    this.nextBeatTime = context.currentTime + 0.3;
  },

  setVolume(this: RulesAudio, key: RulesVolumeKey, value: number): void {
    this.volume[key] = value;
    if (!this.context) return;

    if (key === "master" && this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : value;
    }
    if (key === "music" && this.musicGain)
      this.musicGain.gain.value = value * 0.42;
    if (key === "sfx" && this.effectsGain)
      this.effectsGain.gain.value = value * 0.7;
    if (key === "amb" && this.ambienceGain)
      this.ambienceGain.gain.value = value * 0.5;
  },

  toggleMute(this: RulesAudio): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.context) {
      const targetVolume = this.muted ? 0 : this.volume.master;
      this.masterGain.gain.setTargetAtTime(
        targetVolume,
        this.context.currentTime,
        0.05,
      );
    }
    return this.muted;
  },
} satisfies Pick<RulesAudio, "init" | "setVolume" | "toggleMute">;

function createAudioBus(
  context: AudioContext,
  masterGain: GainNode,
  initialVolume: number,
): GainNode {
  const bus = context.createGain();
  bus.gain.value = initialVolume;
  bus.connect(masterGain);
  return bus;
}

function createAudioEcho(
  context: AudioContext,
  masterGain: GainNode,
): DelayNode {
  const echoDelay = context.createDelay(1.2);
  echoDelay.delayTime.value = 0.36;

  const feedbackGain = context.createGain();
  feedbackGain.gain.value = 0.32;
  const lowPass = context.createBiquadFilter();
  lowPass.type = "lowpass";
  lowPass.frequency.value = 2200;

  echoDelay.connect(lowPass);
  lowPass.connect(feedbackGain);
  feedbackGain.connect(echoDelay);

  const echoReturn = context.createGain();
  echoReturn.gain.value = 0.35;
  lowPass.connect(echoReturn);
  echoReturn.connect(masterGain);
  return echoDelay;
}

function createAudioNoiseBuffer(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(
    1,
    context.sampleRate * 2,
    context.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index++) {
    samples[index] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createAudioAmbienceBeds(
  context: AudioContext,
  noiseBuffer: AudioBuffer,
  ambienceGain: GainNode,
): Record<string, RulesAudioBed> {
  const bedSettings: Array<[string, BiquadFilterType, number, number]> = [
    ["wind", "bandpass", 520, 0.7],
    ["water", "lowpass", 900, 0.4],
    ["deep", "lowpass", 140, 1.2],
  ];
  const beds: Record<string, RulesAudioBed> = {};

  for (const [name, filterType, frequencyHz, quality] of bedSettings) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;

    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequencyHz;
    filter.Q.value = quality;

    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ambienceGain);
    source.start();
    beds[name] = { gain, filter };
  }

  return beds;
}
