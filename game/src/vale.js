// Emberfall — the Ashen Vale itself: terrain, harvest nodes, the day/night
// clock and the weather. One job: own the world the hero walks in and
// answer "what is the ground / the time / the sky doing right now".
// No drawing and no browser in here — the painter asks, this answers.

import { TUNE } from './tuning.js';

export const NODE_PINE = 'pine';
export const NODE_STONE = 'stone';
export const NODE_BERRY = 'berry';
export const NODE_CAP = 'cap';

export const WEATHER_CLEAR = 'clear';
export const WEATHER_RAIN = 'rain';

function groundHeightAt(x, phase) {
  // Rolling ground from two slow sines: gentle enough to walk, varied
  // enough to read as hills.
  return TUNE.world.ground
    + Math.sin(x * 0.0016 + phase) * 26
    + Math.sin(x * 0.0042 + phase * 2.3) * 10;
}

export class Vale {
  constructor(dice, seed) {
    this.dice = dice;
    this.phase = ((seed % 1000) / 1000) * Math.PI * 2;
    this.time = 0; // seconds since dawn of day 1
    this.day = 1;
    this.weather = WEATHER_CLEAR;
    this.weatherTimer = dice.between(40, 90);
    this.rainLeft = 0;
    this.nodes = [];
    this._scatter();
  }

  _scatter() {
    const plan = [
      [NODE_PINE, 14], [NODE_STONE, 9], [NODE_BERRY, 10], [NODE_CAP, 8],
    ];
    for (const [kind, count] of plan) {
      for (let i = 0; i < count; i += 1) {
        this.nodes.push(this._growNode(kind, 90 + this.dice.between(0, TUNE.world.width - 180)));
      }
    }
  }

  _growNode(kind, x) {
    const y = groundHeightAt(x, this.phase);
    const size = kind === NODE_PINE ? this.dice.between(0.85, 1.3)
      : kind === NODE_STONE ? this.dice.between(0.8, 1.25)
        : kind === NODE_BERRY ? this.dice.between(0.9, 1.2)
          : this.dice.between(0.8, 1.15);
    const yield_ = kind === NODE_PINE ? TUNE.harvest.pineWood
      : kind === NODE_STONE ? TUNE.harvest.stoneRock
        : kind === NODE_BERRY ? TUNE.harvest.berryBush
          : TUNE.harvest.capPatch;
    return {
      kind, x, y, size, yield: yield_, taken: false,
      regrow: 0, sway: this.dice.between(0, Math.PI * 2),
    };
  }

  groundAt(x) {
    return groundHeightAt(Math.max(0, Math.min(TUNE.world.width, x)), this.phase);
  }

  /** Fraction of the current day that has passed: 0 at dawn, 1 at next dawn. */
  dayFrac() {
    return (this.time % TUNE.daySeconds) / TUNE.daySeconds;
  }

  isNight() {
    return this.dayFrac() >= TUNE.daylight;
  }

  isDusk() {
    const f = this.dayFrac();
    return f >= TUNE.daylight - 0.07 && f < TUNE.daylight;
  }

  /** 0 = full daylight, 1 = deepest night. Smooth through dusk and dawn. */
  darkness() {
    const f = this.dayFrac();
    if (f < TUNE.daylight - 0.07) return 0;
    if (f < TUNE.daylight) return (f - (TUNE.daylight - 0.07)) / 0.07;
    if (f < 0.93) return 1;
    return 1 - (f - 0.93) / 0.07;
  }

  /** Clock text for the HUD, e.g. "Day 2 · 12:43": dawn is 06:00. */
  clockLabel() {
    const f = this.dayFrac();
    const minutes = Math.floor(f * 24 * 60) + 6 * 60;
    const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    return `Day ${this.day} · ${hh}:${mm}`;
  }

  /** Advance the clock and the weather; returns true when a new day dawns. */
  advance(dt) {
    this.time += dt;
    const day = 1 + Math.floor(this.time / TUNE.daySeconds);
    const dawn = day !== this.day;
    this.day = day;

    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      if (this.weather === WEATHER_CLEAR && this.dice.maybe(TUNE.weather.rainChance)) {
        this.weather = WEATHER_RAIN;
        this.rainLeft = this.dice.between(TUNE.weather.rainShort, TUNE.weather.rainLong);
        this.weatherTimer = this.rainLeft;
      } else {
        this.weather = WEATHER_CLEAR;
        this.weatherTimer = this.dice.between(35, 80);
      }
    }
    if (this.weather === WEATHER_RAIN) this.rainLeft -= dt;

    for (const node of this.nodes) {
      if (node.taken) {
        node.regrow -= dt;
        if (node.regrow <= 0) {
          // A fresh sprout elsewhere in the valley, not the same stump.
          node.x = 90 + this.dice.between(0, TUNE.world.width - 180);
          node.y = groundHeightAt(node.x, this.phase);
          node.taken = false;
          node.yield = node.kind === NODE_PINE ? TUNE.harvest.pineWood
            : node.kind === NODE_STONE ? TUNE.harvest.stoneRock
              : node.kind === NODE_BERRY ? TUNE.harvest.berryBush
                : TUNE.harvest.capPatch;
        }
      }
    }
    return dawn;
  }

  /** Nearest harvestable node within `reach` of x, or null. */
  nearestHarvest(x, reach) {
    let best = null;
    let bestDist = reach;
    for (const node of this.nodes) {
      if (node.taken || node.yield <= 0) continue;
      const d = Math.abs(node.x - x);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  harvestLabel(node) {
    if (node.kind === NODE_PINE) return 'Pine — hold E to chop';
    if (node.kind === NODE_STONE) return 'Boulder — hold E to mine';
    if (node.kind === NODE_BERRY) return 'Berry bush — hold E to pick';
    return 'Pale cap — hold E to gather';
  }
}
