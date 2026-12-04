// Winter state: the edition, the scrapbook and firsts.


export interface WinterEditionMarlene {
  pct: number;
  month: string;
  heat: number;
  rain: number;
  text: string;
  spark: number[];
}

export interface WinterEdition {
  year: number;
  headline: string;
  sub: string | null;
  briefs: string[];
  marlene: WinterEditionMarlene;
  fad: string | null;
  judges: string;
  mood: string | null;
  letters: string[];
  column: string[];
  classified: string;
  classifiedItem: string;
}

export interface Winter {
  stage: string | null;
  year: number;
  plot: number;
  carved: boolean;
  skipped: boolean;
  stencil: string | null;
  ink: number;
  lot: string[];
  candy: number;
  repStart: number;
  edition: WinterEdition | null;
}

export interface Scrapbook {
  year: number;
  headline: string;
  name: string | null;
  weight: number | null;
  pct: number | null;
  place: number | null;
  pretty: number | null;
  stars: number;
  net: number;
  moment: string | null;
  split: 'blowout' | null;
  exhibition: boolean;
  mustache: boolean;
  est: number | null;
}

export interface FirstsCareer {
  y: number;
  d: number;
}

export interface Firsts {
  career: Record<string, FirstsCareer>;
  year: Record<string, number>;
}
