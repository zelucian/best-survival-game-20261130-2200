// Emberfall — seeded chance rolls (mulberry32).
// Single purpose: repeatable draws so the valley, the skies and the staged
// captures come out identical from one seed. Nothing here consults the
// clock or Math.random, so the same seed always shuffles the same valley.

export class SeededDice {
  constructor(seed) {
    this.seedState = (seed >>> 0) || 1;
  }

  /** Next draw in [0, 1). */
  next() {
    this.seedState = (this.seedState + 0x6d2b79f5) >>> 0;
    let scrambled = this.seedState;
    scrambled = Math.imul(scrambled ^ (scrambled >>> 15), scrambled | 1);
    scrambled ^= scrambled + Math.imul(scrambled ^ (scrambled >>> 7), scrambled | 61);
    return ((scrambled ^ (scrambled >>> 14)) >>> 0) / 4294967296;
  }

  /** A number in [min, max). */
  range(min, max) {
    return min + this.next() * (max - min);
  }

  /** A whole number in [min, max], both ends included. */
  wholeInt(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  /** One item of a list, uniformly. */
  pick(list) {
    if (!list.length) return undefined;
    return list[Math.floor(this.next() * list.length)];
  }

  /** True with the given probability. */
  chance(probability) {
    return this.next() < probability;
  }
}
