/**
 * The diffuse tail: a feedback delay network (four lines of 30–44 ms mixed by
 * a Householder matrix, each losing 60 dB per RT60), which builds the dense,
 * exponentially decaying echo of a room for a few operations a sample, where
 * sparse taps would need hundreds. It is fed the speaker 4 ms late, so its
 * first returns come after the sparse early reflections it continues.
 */
export class Fdn {
  private readonly l0: Float64Array;
  private readonly l1: Float64Array;
  private readonly l2: Float64Array;
  private readonly l3: Float64Array;
  private p0 = 0;
  private p1 = 0;
  private p2 = 0;
  private p3 = 0;
  private readonly g0: number;
  private readonly g1: number;
  private readonly g2: number;
  private readonly g3: number;
  /** Output gain: set so the tail carries its share of the room's diffuse energy. */
  scale = 1;

  constructor(sr: number, rt60: number) {
    const len = (s: number) => Math.round(s * sr) | 1;
    this.l0 = new Float64Array(len(0.0297));
    this.l1 = new Float64Array(len(0.0371));
    this.l2 = new Float64Array(len(0.0411));
    this.l3 = new Float64Array(len(0.0437));
    const g = (n: number) => Math.pow(10, (-3 * n) / (sr * rt60));
    this.g0 = g(this.l0.length);
    this.g1 = g(this.l1.length);
    this.g2 = g(this.l2.length);
    this.g3 = g(this.l3.length);
  }

  run(x: number): number {
    const v0 = this.g0 * this.l0[this.p0]!;
    const v1 = this.g1 * this.l1[this.p1]!;
    const v2 = this.g2 * this.l2[this.p2]!;
    const v3 = this.g3 * this.l3[this.p3]!;
    const h = 0.5 * (v0 + v1 + v2 + v3);
    this.l0[this.p0] = v0 - h + x;
    this.l1[this.p1] = v1 - h + x;
    this.l2[this.p2] = v2 - h + x;
    this.l3[this.p3] = v3 - h + x;
    if (++this.p0 === this.l0.length) this.p0 = 0;
    if (++this.p1 === this.l1.length) this.p1 = 0;
    if (++this.p2 === this.l2.length) this.p2 = 0;
    if (++this.p3 === this.l3.length) this.p3 = 0;
    return this.scale * (v0 + v1 + v2 + v3);
  }

  /** Energy of the unscaled impulse response over `n` samples (and the state cleared again). */
  energy(n: number): number {
    const keep = this.scale;
    this.scale = 1;
    let e = 0;
    for (let i = 0; i < n; i++) {
      const y = this.run(i === 0 ? 1 : 0);
      e += y * y;
    }
    this.l0.fill(0);
    this.l1.fill(0);
    this.l2.fill(0);
    this.l3.fill(0);
    this.scale = keep;
    return e;
  }
}
