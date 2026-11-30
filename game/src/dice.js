// Emberfall — deterministic dice (mulberry32).
// One job: seeded rolls so the valley, the weather and the staged
// screenshots reproduce exactly from one seed. Nothing here reads the
// clock or Math.random, so the same seed always deals the same valley.

export class Dice {
  constructor(seed) {
    this.state = (seed >>> 0) || 1;
  }

  /** Next roll in [0, 1). */
  roll() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** A number in [min, max). */
  between(min, max) {
    return min + this.roll() * (max - min);
  }

  /** A whole number in [min, max], both ends included. */
  whole(min, max) {
    return Math.floor(this.between(min, max + 1));
  }

  /** One item of a list, uniformly. */
  pickOne(list) {
    if (!list.length) return undefined;
    return list[Math.floor(this.roll() * list.length)];
  }

  /** True with the given probability. */
  maybe(probability) {
    return this.roll() < probability;
  }
}
