// Genetics state: genomes, seeds, pollen and offers.

export type Plump = "Plump" | "Average" | "Thin";

/** One haplotype, the loci in order S1, COL, S2, DEN, S3, EVN, TGH, SHP (genetics.ts names them). */
export type Haplotype = [
  number,
  string,
  number,
  number,
  number,
  number,
  number,
  string,
];

/** A diploid genome: plain JSON. `mut` names the mutation a gamete carried ('white' or 'stripe'). */
export interface Genome {
  a: Haplotype;
  b: Haplotype;
  F: number;
  het: boolean;
  anc: Record<string, number>;
  stripe: number;
  mut?: string;
}

export interface GeneticsSeedMother {
  short: string;
  seed: string | null;
  weight: number | null;
  est: number | null;
  pct: number | null;
  colour: string;
  shape: string;
  stripe: boolean;
  dmg: boolean;
  name: string;
  year: number;
}

export interface GeneticsSeedFather {
  kind: string;
  name: string;
  line: string | null;
}

export interface GeneticsSeed {
  id: string;
  name: string;
  short: string;
  year: number;
  source: string;
  genome: Genome;
  F: number;
  plump: Plump;
  mother: GeneticsSeedMother;
  father: GeneticsSeedFather;
  backup?: boolean;
}

export interface GeneticsPollen {
  id: string;
  line: string;
  W: number;
  name: string;
  price: number;
  genome: Genome;
}

export interface GeneticsOfferBase {
  id: string;
  line: string;
  name: string;
  price: number;
  bought?: boolean;
}

/** A Grange pollen pack. */
export interface GeneticsPollenOffer extends GeneticsOfferBase {
  kind: "pollen";
  W: number;
  genome: Genome;
}

/** A Grange seed lot, or the mystery packet (W is null). */
export interface GeneticsSeedOffer extends GeneticsOfferBase {
  kind: "seed" | "mystery";
  W: number | null;
  genomes: Genome[];
}

export type GeneticsOffer = GeneticsPollenOffer | GeneticsSeedOffer;

export interface Genetics {
  seeds: GeneticsSeed[];
  pollen: GeneticsPollen[];
  plant: [string | null, string | null];
  offers: GeneticsOffer[];
  lotYear: number;
  sold: number;
  nextId: number;
}
