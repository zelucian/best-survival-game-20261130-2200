// Emberfall — the Ashen Vale itself: terrain, harvest nodes, the day/night
// clock and the weather. One purpose: own the world the hero walks in and
// answer "what is the ground / the time / the sky doing right now".
// No drawing and no browser in here — the painter asks, this answers.

import { TUNE } from './tuning.js';

export const KIND_PINE = 'pine';
export const KIND_STONE = 'stone';
export const KIND_BERRY = 'berry';
export const KIND_CAP = 'cap';

export const SKY_CLEAR = 'clear';
export const SKY_RAIN = 'rain';

function terrainHeight(x, phase) {
  // Rolling ground from two slow sines: gentle enough to walk, varied
  // enough to read as hills.
  return TUNE.world.ground
    + Math.sin(x * 0.0016 + phase) * 26
    + Math.sin(x * 0.0042 + phase * 2.3) * 10;
}

export class Vale {
  constructor(rng, seed) {
    this.rng = rng;
    this.terrainPhase = ((seed % 1000) / 1000) * Math.PI * 2;
    this.time = 0; // seconds since dawn of day 1
    this.day = 1;
    this.weather = SKY_CLEAR;
    this.weatherClock = rng.range(40, 90);
    this.rainTime = 0;
    this.nodes = [];
    this._seedNodes();
  }

  _seedNodes() {
    const spawnPlan = [
      [KIND_PINE, 14], [KIND_STONE, 9], [KIND_BERRY, 10], [KIND_CAP, 8],
    ];
    for (const [kind, total] of spawnPlan) {
      for (let i = 0; i < total; i += 1) {
        this.nodes.push(this._plantNode(kind, 90 + this.rng.range(0, TUNE.world.width - 180)));
      }
    }
  }

  _plantNode(kind, x) {
    const y = terrainHeight(x, this.terrainPhase);
    const scale = kind === KIND_PINE ? this.rng.range(0.85, 1.3)
      : kind === KIND_STONE ? this.rng.range(0.8, 1.25)
        : kind === KIND_BERRY ? this.rng.range(0.9, 1.2)
          : this.rng.range(0.8, 1.15);
    const stock = kind === KIND_PINE ? TUNE.harvest.pineWood
      : kind === KIND_STONE ? TUNE.harvest.stoneRock
        : kind === KIND_BERRY ? TUNE.harvest.berryBush
          : TUNE.harvest.capPatch;
    return {
      kind, x, y, size: scale, stock, stripped: false,
      regrowIn: 0, swayPhase: this.rng.range(0, Math.PI * 2),
    };
  }

  groundHeight(x) {
    return terrainHeight(Math.max(0, Math.min(TUNE.world.width, x)), this.terrainPhase);
  }

  /** Fraction of the current day that has passed: 0 at dawn, 1 at next dawn. */
  dayFraction() {
    return (this.time % TUNE.daySeconds) / TUNE.daySeconds;
  }

  nightNow() {
    return this.dayFraction() >= TUNE.daylight;
  }

  duskNow() {
    const frac = this.dayFraction();
    return frac >= TUNE.daylight - 0.07 && frac < TUNE.daylight;
  }

  /** 0 = full daylight, 1 = deepest night. Smooth through dusk and dawn. */
  nightDepth() {
    const frac = this.dayFraction();
    if (frac < TUNE.daylight - 0.07) return 0;
    if (frac < TUNE.daylight) return (frac - (TUNE.daylight - 0.07)) / 0.07;
    if (frac < 0.93) return 1;
    return 1 - (frac - 0.93) / 0.07;
  }

  /** Clock text for the HUD, e.g. "Day 2 · 12:43": dawn is 06:00. */
  clockText() {
    const frac = this.dayFraction();
    const minutes = Math.floor(frac * 24 * 60) + 6 * 60;
    const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    return `Day ${this.day} · ${hh}:${mm}`;
  }

  /** Advance the clock and the weather; returns true when a new day dawns. */
  tickClock(dt) {
    this.time += dt;
    const dayCount = 1 + Math.floor(this.time / TUNE.daySeconds);
    const isNewDay = dayCount !== this.day;
    this.day = dayCount;

    this.weatherClock -= dt;
    if (this.weatherClock <= 0) {
      if (this.weather === SKY_CLEAR && this.rng.chance(TUNE.weather.rainChance)) {
        this.weather = SKY_RAIN;
        this.rainTime = this.rng.range(TUNE.weather.rainShort, TUNE.weather.rainLong);
        this.weatherClock = this.rainTime;
      } else {
        this.weather = SKY_CLEAR;
        this.weatherClock = this.rng.range(35, 80);
      }
    }
    if (this.weather === SKY_RAIN) this.rainTime -= dt;

    for (const node of this.nodes) {
      if (node.stripped) {
        node.regrowIn -= dt;
        if (node.regrowIn <= 0) {
          // A fresh sprout elsewhere in the valley, not the same stump.
          node.x = 90 + this.rng.range(0, TUNE.world.width - 180);
          node.y = terrainHeight(node.x, this.terrainPhase);
          node.stripped = false;
          node.stock = node.kind === KIND_PINE ? TUNE.harvest.pineWood
            : node.kind === KIND_STONE ? TUNE.harvest.stoneRock
              : node.kind === KIND_BERRY ? TUNE.harvest.berryBush
                : TUNE.harvest.capPatch;
        }
      }
    }
    return isNewDay;
  }

  /** Nearest harvestable node within `reach` of x, or null. */
  nearestNode(x, reach) {
    let closest = null;
    let closestDist = reach;
    for (const node of this.nodes) {
      if (node.stripped || node.stock <= 0) continue;
      const dist = Math.abs(node.x - x);
      if (dist < closestDist) {
        closestDist = dist;
        closest = node;
      }
    }
    return closest;
  }

  nodeHint(node) {
    if (node.kind === KIND_PINE) return 'Pine — hold E to chop';
    if (node.kind === KIND_STONE) return 'Boulder — hold E to mine';
    if (node.kind === KIND_BERRY) return 'Berry bush — hold E to pick';
    return 'Pale cap — hold E to gather';
  }
}
