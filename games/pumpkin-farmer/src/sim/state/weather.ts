// Weather state: forecasts, the scripted days and the archetype in play.
import type { T } from '../tuning.js';

export interface WeatherForecast {
  day: number;
  f: number;
  heat: number;
  rain: number;
  sd: number;
}

export interface WeatherDay {
  f: number;
  heat: number;
  rain: number;
}

export interface WeatherScript {
  kelp: number;
  heat: number[];
  heatW3: number[];
}

export type ArchetypeId = keyof typeof T.weather.archetypes;

export interface Weather {
  f: number;
  heat: number;
  rain: number;
  archetype: ArchetypeId;
  hint: ArchetypeId;
  forecast: WeatherForecast[];
  days: WeatherDay[];
  script: WeatherScript | null;
}
