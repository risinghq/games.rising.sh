const AUDIO_MOODS: Record<string, RulesMood> = {
  village: {
    rootMidi: 62,
    scale: [0, 2, 4, 7, 9],
    tempoBpm: 84,
    padIntervals: [0, 7, 16],
    melodyDensity: 0.55,
    octaveSemitones: 12,
  },
  night: {
    rootMidi: 57,
    scale: [0, 3, 5, 7, 10],
    tempoBpm: 70,
    padIntervals: [0, 7, 15],
    melodyDensity: 0.4,
    octaveSemitones: 12,
  },
  wild: {
    rootMidi: 55,
    scale: [0, 2, 3, 7, 9],
    tempoBpm: 74,
    padIntervals: [0, 7, 14],
    melodyDensity: 0.42,
    octaveSemitones: 12,
  },
  gloam: {
    rootMidi: 50,
    scale: [0, 1, 5, 6, 10],
    tempoBpm: 58,
    padIntervals: [0, 6, 13],
    melodyDensity: 0.3,
    octaveSemitones: 12,
  },
  under: {
    rootMidi: 45,
    scale: [0, 3, 5, 7, 8],
    tempoBpm: 60,
    padIntervals: [0, 7, 12],
    melodyDensity: 0.28,
    octaveSemitones: 12,
  },
  combat: {
    rootMidi: 52,
    scale: [0, 3, 5, 7, 10],
    tempoBpm: 118,
    padIntervals: [0, 7, 12],
    melodyDensity: 0.75,
    octaveSemitones: 12,
    hasDrums: true,
  },
  end: {
    rootMidi: 60,
    scale: [0, 2, 4, 7, 9],
    tempoBpm: 76,
    padIntervals: [0, 4, 7, 11],
    melodyDensity: 0.6,
    octaveSemitones: 12,
  },
  hush: {
    rootMidi: 50,
    scale: [0, 5, 7],
    tempoBpm: 50,
    padIntervals: [0, 7],
    melodyDensity: 0.15,
    octaveSemitones: 12,
  },
};

const AUDIO_MUSIC = {
  moods: AUDIO_MOODS,

  midiToFrequency(note: number): number {
    return 440 * Math.pow(2, (note - 69) / 12);
  },

  update(this: RulesAudio, deltaSeconds: number): void {
    if (!this.enabled) return;
    const context = this.context;
    if (!context) return;

    const underground = !!UG.zone;
    const gloamIntensity = wGloam(player.x, player.z);
    const fenIntensity = wFen(player.x, player.z);
    const riverIntensity = clamp(1 - (riverDist(player.x, player.z) - 6) / 18, 0, 1);
    const setBedVolume = (name: string, volume: number): void => {
      if (Number.isFinite(volume)) {
        this.ambienceBeds[name].gain.gain.setTargetAtTime(volume, context.currentTime, 0.6);
      }
    };

    const windVolume = underground
      ? 0.02
      : 0.05 +
        0.05 * Math.sin(performance.now() / 4300) +
        NIGHT * 0.03 +
        mountainH(player.x, player.z) * 0.006;
    setBedVolume("wind", windVolume);
    setBedVolume("water", underground ? 0 : Math.max(riverIntensity * 0.12, fenIntensity * 0.07));
    setBedVolume("deep", underground ? 0.22 : gloamIntensity * 0.1);

    if (!underground && NIGHT > 0.55 && gloamIntensity < 0.3 && R() < deltaSeconds * 2.2) {
      const frequencyHz = rnd(4200, 5200);
      for (let index = 0; index < 3; index++) {
        this.tone(frequencyHz, 0.04, {
          type: "sine",
          volume: 0.012,
          delaySeconds: index * 0.06,
          output: this.ambienceGain,
        });
      }
    }

    if (underground && R() < deltaSeconds * 0.5) {
      this.tone(rnd(1800, 2600), 0.18, {
        type: "sine",
        volume: 0.03,
        endFrequencyMultiplier: 0.6,
        output: this.ambienceGain,
        echo: true,
      });
    }

    let nearestFireDistance = 99;
    for (const fire of KFIRES) {
      if (fire.lit) {
        nearestFireDistance = Math.min(
          nearestFireDistance,
          Math.hypot(fire.x - player.x, fire.z - player.z),
        );
      }
    }
    if (nearestFireDistance < 7 && R() < deltaSeconds * 6 * (1 - nearestFireDistance / 7)) {
      this.noise(0.05, {
        startFrequencyHz: rnd(1500, 4000),
        volume: 0.05 * (1 - nearestFireDistance / 7),
        output: this.ambienceGain,
      });
    }

    let mood = underground
      ? "under"
      : gloamIntensity > 0.5
        ? "gloam"
        : NIGHT > 0.5
          ? "night"
          : Math.hypot(player.x, player.z) > 70
            ? "wild"
            : "village";
    if (
      COMBAT.enemies.some(
        (enemy) => enemy.alive && Math.hypot(enemy.x - player.x, enemy.z - player.z) < 16,
      )
    ) {
      mood = "combat";
    }
    if (this.forcedMood) mood = this.forcedMood;
    this.currentMood = mood;

    scheduleRulesMusic(this, context, this.moods[mood]);
  },
} satisfies Pick<RulesAudio, "moods" | "midiToFrequency" | "update">;

function scheduleRulesMusic(audio: RulesAudio, context: AudioContext, mood: RulesMood): void {
  const secondsPerBeat = 60 / mood.tempoBpm / 2;
  while (audio.nextBeatTime < context.currentTime + 0.25) {
    const beatTime = audio.nextBeatTime;
    const beatIndex = audio.beatIndex++;

    if (beatIndex % 16 === 0) {
      const addedInterval = beatIndex % 64 >= 32 && mood.scale.length > 3 ? mood.scale[3] - 7 : 0;
      for (const interval of mood.padIntervals) {
        const note = mood.rootMidi - 12 + interval + addedInterval;
        audio.tone(audio.midiToFrequency(note), secondsPerBeat * 16, {
          type: "sawtooth",
          volume: 0.022,
          attackSeconds: 1.4,
          lowPassFrequencyHz: 700,
          startAt: beatTime,
          output: audio.musicGain,
        });
      }
    }

    if (beatIndex % 4 === 0) {
      const noteOffset = beatIndex % 32 >= 16 ? mood.scale[2] : 0;
      const note = mood.rootMidi - 24 + noteOffset;
      audio.tone(audio.midiToFrequency(note), secondsPerBeat * 3.5, {
        type: "sine",
        volume: 0.07,
        attackSeconds: 0.02,
        startAt: beatTime,
        output: audio.musicGain,
      });
    }

    if (R() < mood.melodyDensity * (beatIndex % 2 === 0 ? 1 : 0.5)) {
      const steps = [-2, -1, -1, 1, 1, 2, 0];
      audio.melodyDegree = clamp(
        (audio.melodyDegree ?? 5) + pick(steps),
        0,
        mood.scale.length * 2 - 1,
      );
      const degree = audio.melodyDegree ?? 5;
      const note =
        mood.rootMidi +
        mood.scale[degree % mood.scale.length] +
        Math.floor(degree / mood.scale.length) * mood.octaveSemitones;
      audio.tone(audio.midiToFrequency(note), secondsPerBeat * 3, {
        type: "triangle",
        volume: 0.05,
        attackSeconds: 0.01,
        lowPassFrequencyHz: 2400,
        startAt: beatTime,
        output: audio.musicGain,
        echo: true,
      });
    }

    if (mood.hasDrums && beatIndex % 2 === 0) {
      const isDownbeat = beatIndex % 4 === 0;
      audio.noise(0.08, {
        startFrequencyHz: isDownbeat ? 120 : 2000,
        volume: isDownbeat ? 0.12 : 0.04,
        filterType: isDownbeat ? "lowpass" : "highpass",
        startAt: beatTime,
        output: audio.musicGain,
      });
    }

    audio.nextBeatTime += secondsPerBeat;
  }
}
