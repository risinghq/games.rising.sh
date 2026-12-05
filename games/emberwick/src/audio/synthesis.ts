import type {
  RulesAudio,
  RulesNoiseOptions,
  RulesToneOptions,
} from ".//index.js";

export const AUDIO_SYNTHESIS = {
  tone(
    this: RulesAudio,
    frequencyHz: number,
    durationSeconds: number,
    options: RulesToneOptions = {},
  ): void {
    if (!this.enabled || !this.context || !this.effectsGain) return;

    const context = this.context;
    const startAt =
      (options.startAt ?? context.currentTime) + (options.delaySeconds || 0);
    if (
      !Number.isFinite(frequencyHz) ||
      !Number.isFinite(startAt) ||
      !Number.isFinite(durationSeconds)
    ) {
      return;
    }

    const oscillator = context.createOscillator();
    oscillator.type = options.type || "sine";
    oscillator.frequency.setValueAtTime(frequencyHz, startAt);
    if (options.endFrequencyMultiplier) {
      const endFrequencyHz = Math.max(
        20,
        frequencyHz * options.endFrequencyMultiplier,
      );
      oscillator.frequency.exponentialRampToValueAtTime(
        endFrequencyHz,
        startAt + durationSeconds,
      );
    }

    const envelope = context.createGain();
    const attackSeconds = options.attackSeconds ?? 0.005;
    const peakVolume = options.volume ?? 0.2;
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(
      peakVolume,
      startAt + attackSeconds,
    );
    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      startAt + durationSeconds,
    );

    let output: AudioNode = oscillator;
    if (options.lowPassFrequencyHz) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = options.lowPassFrequencyHz;
      oscillator.connect(filter);
      output = filter;
    }

    output.connect(envelope);
    envelope.connect(options.output || this.effectsGain);
    if (options.echo && this.echoDelay) envelope.connect(this.echoDelay);

    oscillator.start(startAt);
    oscillator.stop(startAt + durationSeconds + 0.05);
  },

  noise(
    this: RulesAudio,
    durationSeconds: number,
    options: RulesNoiseOptions = {},
  ): void {
    if (
      !this.enabled ||
      !this.context ||
      !this.noiseBuffer ||
      !this.effectsGain
    )
      return;

    const context = this.context;
    const startAt =
      (options.startAt ?? context.currentTime) + (options.delaySeconds || 0);
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.playbackRate.value = options.playbackRate || 1;

    const filter = context.createBiquadFilter();
    filter.type = options.filterType || "bandpass";
    filter.frequency.setValueAtTime(options.startFrequencyHz || 1200, startAt);
    filter.Q.value = options.quality ?? 0.8;
    if (options.endFrequencyHz) {
      filter.frequency.exponentialRampToValueAtTime(
        options.endFrequencyHz,
        startAt + durationSeconds,
      );
    }

    const envelope = context.createGain();
    const peakVolume = options.volume ?? 0.2;
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(
      peakVolume,
      startAt + (options.attackSeconds ?? 0.01),
    );
    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      startAt + durationSeconds,
    );

    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(options.output || this.effectsGain);
    if (options.echo && this.echoDelay) envelope.connect(this.echoDelay);

    source.start(startAt, Math.random() * 1.5);
    source.stop(startAt + durationSeconds + 0.05);
  },
} satisfies Pick<RulesAudio, "tone" | "noise">;
