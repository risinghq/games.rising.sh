// Interface and world sounds: menu clicks, quest and bell chimes, movement.
import type { RulesAudio } from "../index.js";

export const AUDIO_INTERFACE_EFFECTS = {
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

  chime(this: RulesAudio, count = 3): void {
    const notesHz = [523, 587, 659, 784, 880, 1046];
    for (let index = 0; index < count; index++) {
      this.tone(notesHz[index % notesHz.length]!, 0.9, {
        type: "sine",
        volume: 0.06,
        delaySeconds: index * 0.09,
        echo: true,
      });
    }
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
      this.tone(196 * 2.76, 2.0, {
        type: "sine",
        volume: 0.05,
        delaySeconds,
        echo: true,
      });
      this.tone(196 * 5.4, 1.0, { type: "sine", volume: 0.025, delaySeconds });
    }
  },

  quest(this: RulesAudio): void {
    this.tone(587, 0.4, { type: "triangle", volume: 0.07 });
    this.tone(880, 0.7, {
      type: "triangle",
      volume: 0.07,
      delaySeconds: 0.14,
      echo: true,
    });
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
    const frequencyHz =
      surface === "wood" ? 900 : surface === "stone" ? 1800 : 500;
    this.noise(0.07, {
      startFrequencyHz: frequencyHz,
      volume: 0.035,
      filterType: "bandpass",
      quality: 1.2,
    });
  },
} satisfies Pick<
  RulesAudio,
  "blip" | "click" | "chime" | "bell" | "quest" | "dash" | "step"
>;
