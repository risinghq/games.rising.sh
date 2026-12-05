// Combat sounds: damage, deaths, fire, impacts and the troll's roar.
import { rnd } from "../../core/shared.js";
import type { RulesAudio } from "../index.js";

export const AUDIO_COMBAT_EFFECTS = {
  hurt(this: RulesAudio): void {
    this.tone(90, 0.3, {
      type: "sine",
      volume: 0.25,
      endFrequencyMultiplier: 0.6,
    });
    this.noise(0.3, {
      startFrequencyHz: 400,
      volume: 0.12,
      filterType: "lowpass",
    });
  },

  gloamDie(this: RulesAudio): void {
    this.noise(0.9, {
      startFrequencyHz: 2600,
      endFrequencyHz: 200,
      volume: 0.12,
      quality: 2,
    });
    this.tone(330, 0.7, {
      type: "sine",
      volume: 0.05,
      endFrequencyMultiplier: 0.4,
    });
  },

  faint(this: RulesAudio): void {
    this.tone(220, 2.2, {
      type: "sine",
      volume: 0.1,
      endFrequencyMultiplier: 0.5,
      attackSeconds: 0.4,
    });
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
    this.tone(55, 0.6, {
      type: "sine",
      volume: 0.4,
      endFrequencyMultiplier: 0.5,
    });
    this.noise(0.4, {
      startFrequencyHz: 200,
      volume: 0.2,
      filterType: "lowpass",
    });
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

  thud(this: RulesAudio): void {
    this.tone(120, 0.15, {
      type: "sine",
      volume: 0.18,
      endFrequencyMultiplier: 0.6,
    });
    this.noise(0.1, { startFrequencyHz: 900, volume: 0.06 });
  },
} satisfies Pick<
  RulesAudio,
  | "hurt"
  | "gloamDie"
  | "faint"
  | "burn"
  | "crash"
  | "slam"
  | "roar"
  | "bossDie"
  | "thud"
>;
