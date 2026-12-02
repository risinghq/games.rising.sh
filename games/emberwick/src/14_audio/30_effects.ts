const AUDIO_EFFECTS = {
  blip(this: RulesAudio, value = 2): void {
    this.tone(300 + value * 46, 0.05, {
      type: "triangle",
      volume: 0.035,
      lowPassFrequencyHz: 1800,
    });
  },

  click(this: RulesAudio): void {
    this.tone(880, 0.04, { type: "triangle", volume: 0.06 });
  },

  whoosh(this: RulesAudio, kind: string): void {
    this.noise(0.7, {
      startFrequencyHz: 300,
      endFrequencyHz: 2400,
      volume: 0.18,
      attackSeconds: 0.05,
      quality: 0.6,
    });
    this.tone(kind === "ghost" ? 523 : 392, 0.9, {
      type: "sine",
      volume: 0.06,
      delaySeconds: 0.1,
      echo: true,
    });
  },

  draw(this: RulesAudio): void {
    for (let index = 0; index < 5; index++) {
      this.tone(440 * Math.pow(1.122, index * 2), 0.35, {
        type: "sine",
        volume: 0.05,
        delaySeconds: index * 0.12,
        echo: true,
      });
    }
    this.noise(0.9, {
      startFrequencyHz: 600,
      endFrequencyHz: 3000,
      volume: 0.06,
      attackSeconds: 0.2,
    });
  },

  fizzle(this: RulesAudio): void {
    this.noise(0.25, { startFrequencyHz: 2400, endFrequencyHz: 300, volume: 0.08 });
  },

  mend(this: RulesAudio): void {
    for (const [frequencyHz, delaySeconds] of [
      [523, 0],
      [659, 0.08],
      [784, 0.16],
      [1046, 0.3],
    ]) {
      this.tone(frequencyHz, 1.2, {
        type: "sine",
        volume: 0.07,
        delaySeconds,
        echo: true,
      });
    }
  },

  flare(this: RulesAudio): void {
    this.noise(0.5, {
      startFrequencyHz: 900,
      endFrequencyHz: 4000,
      volume: 0.3,
      attackSeconds: 0.01,
      quality: 0.4,
    });
    this.tone(110, 0.5, { type: "sine", volume: 0.3, endFrequencyMultiplier: 0.5 });
    this.tone(880, 0.4, {
      type: "triangle",
      volume: 0.05,
      delaySeconds: 0.02,
      echo: true,
    });
  },

  reveal(this: RulesAudio): void {
    for (let index = 0; index < 8; index++) {
      this.tone(1200 + index * 180, 0.6, {
        type: "sine",
        volume: 0.025,
        delaySeconds: index * 0.05,
        echo: true,
      });
    }
    this.tone(330, 1.6, { type: "sine", volume: 0.06, attackSeconds: 0.3 });
  },

  wisp(this: RulesAudio): void {
    this.tone(660, 0.8, { type: "sine", volume: 0.06, endFrequencyMultiplier: 2.2, echo: true });
    this.tone(990, 0.6, {
      type: "triangle",
      volume: 0.03,
      delaySeconds: 0.1,
      endFrequencyMultiplier: 1.6,
      echo: true,
    });
  },

  chime(this: RulesAudio, count = 3): void {
    const notesHz = [523, 587, 659, 784, 880, 1046];
    for (let index = 0; index < count; index++) {
      this.tone(notesHz[index % notesHz.length], 0.9, {
        type: "sine",
        volume: 0.06,
        delaySeconds: index * 0.09,
        echo: true,
      });
    }
  },

  hurt(this: RulesAudio): void {
    this.tone(90, 0.3, { type: "sine", volume: 0.25, endFrequencyMultiplier: 0.6 });
    this.noise(0.3, { startFrequencyHz: 400, volume: 0.12, filterType: "lowpass" });
  },

  gloamDie(this: RulesAudio): void {
    this.noise(0.9, { startFrequencyHz: 2600, endFrequencyHz: 200, volume: 0.12, quality: 2 });
    this.tone(330, 0.7, { type: "sine", volume: 0.05, endFrequencyMultiplier: 0.4 });
  },

  burn(this: RulesAudio): void {
    for (let index = 0; index < 12; index++) {
      this.noise(0.08, {
        startFrequencyHz: rnd(800, 3000),
        volume: 0.1,
        delaySeconds: index * 0.07,
      });
    }
    this.noise(1.2, {
      startFrequencyHz: 400,
      endFrequencyHz: 1600,
      volume: 0.12,
      attackSeconds: 0.2,
    });
  },

  crash(this: RulesAudio): void {
    this.noise(1.0, {
      startFrequencyHz: 300,
      endFrequencyHz: 80,
      volume: 0.4,
      filterType: "lowpass",
      quality: 0.5,
    });
    for (let index = 0; index < 6; index++) {
      this.noise(0.12, {
        startFrequencyHz: rnd(500, 1500),
        volume: 0.15,
        delaySeconds: 0.1 + index * 0.09,
      });
    }
  },

  slam(this: RulesAudio): void {
    this.tone(55, 0.6, { type: "sine", volume: 0.4, endFrequencyMultiplier: 0.5 });
    this.noise(0.4, { startFrequencyHz: 200, volume: 0.2, filterType: "lowpass" });
  },

  roar(this: RulesAudio): void {
    this.noise(1.6, {
      startFrequencyHz: 160,
      endFrequencyHz: 90,
      volume: 0.35,
      quality: 3,
      attackSeconds: 0.2,
    });
    this.tone(70, 1.4, {
      type: "sawtooth",
      volume: 0.06,
      lowPassFrequencyHz: 300,
      endFrequencyMultiplier: 0.7,
    });
  },

  bossDie(this: RulesAudio): void {
    this.roar();
    for (let index = 0; index < 6; index++) {
      this.tone(262 * Math.pow(1.26, index), 1.6, {
        type: "sine",
        volume: 0.06,
        delaySeconds: 0.8 + index * 0.15,
        echo: true,
      });
    }
  },

  faint(this: RulesAudio): void {
    this.tone(220, 2.2, {
      type: "sine",
      volume: 0.1,
      endFrequencyMultiplier: 0.5,
      attackSeconds: 0.4,
    });
  },

  vision(this: RulesAudio): void {
    this.noise(2.0, {
      startFrequencyHz: 300,
      endFrequencyHz: 3000,
      volume: 0.08,
      attackSeconds: 1.2,
      quality: 3,
    });
    for (let index = 0; index < 4; index++) {
      this.tone(392 * Math.pow(1.5, index % 3), 2.5, {
        type: "sine",
        volume: 0.035,
        delaySeconds: 0.3 + index * 0.4,
        echo: true,
      });
    }
  },

  quest(this: RulesAudio): void {
    this.tone(587, 0.4, { type: "triangle", volume: 0.07 });
    this.tone(880, 0.7, { type: "triangle", volume: 0.07, delaySeconds: 0.14, echo: true });
  },

  spark(this: RulesAudio): void {
    for (const [frequencyHz, delaySeconds] of [
      [392, 0],
      [494, 0.1],
      [587, 0.2],
      [784, 0.32],
    ]) {
      this.tone(frequencyHz, 1.0, {
        type: "triangle",
        volume: 0.06,
        delaySeconds,
        echo: true,
      });
    }
  },

  thud(this: RulesAudio): void {
    this.tone(120, 0.15, { type: "sine", volume: 0.18, endFrequencyMultiplier: 0.6 });
    this.noise(0.1, { startFrequencyHz: 900, volume: 0.06 });
  },

  bolt(this: RulesAudio): void {
    this.tone(1400, 0.25, { type: "sine", volume: 0.04, endFrequencyMultiplier: 0.5 });
  },

  bell(this: RulesAudio, count = 3): void {
    for (let index = 0; index < count; index++) {
      const delaySeconds = index * 1.15;
      this.tone(196, 3.2, {
        type: "sine",
        volume: 0.16,
        delaySeconds,
        attackSeconds: 0.005,
        echo: true,
      });
      this.tone(196 * 2.76, 2.0, { type: "sine", volume: 0.05, delaySeconds, echo: true });
      this.tone(196 * 5.4, 1.0, { type: "sine", volume: 0.025, delaySeconds });
    }
  },

  dash(this: RulesAudio): void {
    this.noise(0.22, {
      startFrequencyHz: 700,
      endFrequencyHz: 2400,
      volume: 0.09,
      attackSeconds: 0.01,
      quality: 0.7,
    });
  },

  step(this: RulesAudio, surface: string): void {
    const frequencyHz = surface === "wood" ? 900 : surface === "stone" ? 1800 : 500;
    this.noise(0.07, {
      startFrequencyHz: frequencyHz,
      volume: 0.035,
      filterType: "bandpass",
      quality: 1.2,
    });
  },
} satisfies Pick<
  RulesAudio,
  | "blip"
  | "click"
  | "whoosh"
  | "draw"
  | "fizzle"
  | "mend"
  | "flare"
  | "reveal"
  | "wisp"
  | "chime"
  | "hurt"
  | "gloamDie"
  | "burn"
  | "crash"
  | "slam"
  | "roar"
  | "bossDie"
  | "faint"
  | "vision"
  | "quest"
  | "spark"
  | "thud"
  | "bolt"
  | "bell"
  | "dash"
  | "step"
>;
