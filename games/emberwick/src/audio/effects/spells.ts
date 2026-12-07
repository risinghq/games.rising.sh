// Spell sounds: casting, healing, revealing, wisps, sparks, bolts and visions.
import type { RulesAudio } from "../index.js";

export const AUDIO_SPELL_EFFECTS = {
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
    this.noise(0.25, {
      startFrequencyHz: 2400,
      endFrequencyHz: 300,
      volume: 0.08,
    });
  },

  mend(this: RulesAudio): void {
    for (const [frequencyHz, delaySeconds] of [
      [523, 0],
      [659, 0.08],
      [784, 0.16],
      [1046, 0.3],
    ] as const) {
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
    this.tone(110, 0.5, {
      type: "sine",
      volume: 0.3,
      endFrequencyMultiplier: 0.5,
    });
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
    this.tone(660, 0.8, {
      type: "sine",
      volume: 0.06,
      endFrequencyMultiplier: 2.2,
      echo: true,
    });
    this.tone(990, 0.6, {
      type: "triangle",
      volume: 0.03,
      delaySeconds: 0.1,
      endFrequencyMultiplier: 1.6,
      echo: true,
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

  spark(this: RulesAudio): void {
    for (const [frequencyHz, delaySeconds] of [
      [392, 0],
      [494, 0.1],
      [587, 0.2],
      [784, 0.32],
    ] as const) {
      this.tone(frequencyHz, 1.0, {
        type: "triangle",
        volume: 0.06,
        delaySeconds,
        echo: true,
      });
    }
  },

  bolt(this: RulesAudio): void {
    this.tone(1400, 0.25, {
      type: "sine",
      volume: 0.04,
      endFrequencyMultiplier: 0.5,
    });
  },
} satisfies Pick<
  RulesAudio,
  | "whoosh"
  | "draw"
  | "fizzle"
  | "mend"
  | "flare"
  | "reveal"
  | "wisp"
  | "vision"
  | "spark"
  | "bolt"
>;
