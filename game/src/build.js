// Emberfall — crafting and building: recipes, the structures they raise
// (campfire, stake wall, lean-to), feeding the fire, and sleeping through
// the night. One job: turn the pack's contents into things that answer
// the dark.

import { RECIPES, TUNE } from './tuning.js';

export const RECIPE_KEYS = RECIPES.map((r) => r.key);

function costText(recipe) {
  const parts = [`${recipe.cost.wood} wood`];
  if (recipe.cost.stone) parts.push(`${recipe.cost.stone} stone`);
  if (recipe.cost.cap) parts.push('1 pale cap');
  return parts.join(' · ');
}

export class Builder {
  constructor(vale) {
    this.vale = vale;
    /** Structures standing in the valley: { kind, x, y, ... }. */
    this.camp = [];
    this.panelOpen = false;
    this.note = '';
    this.noteLeft = 0;
    this.stokeLeft = 0;
  }

  reset() {
    this.camp = [];
    this.panelOpen = false;
    this.note = '';
    this.noteLeft = 0;
    this.stokeLeft = 0;
  }

  recipe(key) {
    return RECIPES.find((r) => r.key === key);
  }

  affordable(hero, key) {
    const r = this.recipe(key);
    if (!r) return false;
    return hero.pack.wood >= (r.cost.wood || 0)
      && hero.pack.stone >= (r.cost.stone || 0)
      && hero.pack.cap >= (r.cost.cap || 0);
  }

  /** Try to build `key` at the hero's feet. Returns a note, or { built } on success. */
  build(hero, key) {
    const r = this.recipe(key);
    if (!r) return null;
    if (!this.affordable(hero, key)) {
      this.note = `Need ${costText(r)} — gather more`;
      this.noteLeft = 2.4;
      return this.note;
    }
    if (key === 'torch') {
      hero.pack.wood -= r.cost.wood;
      hero.pack.cap -= r.cost.cap;
      hero.torch = true;
      this.note = 'Torch lit — its light keeps wolves back';
      this.noteLeft = 2.4;
      return { built: 'torch', note: this.note };
    }
    hero.pack.wood -= r.cost.wood || 0;
    hero.pack.stone -= r.cost.stone || 0;
    const x = hero.x + hero.facing * 56;
    const y = this.vale.groundAt(x);
    if (key === 'fire') {
      this.camp.push({ kind: 'fire', x, y, lit: true, fuel: 1, flicker: 0 });
      this.note = 'Campfire built — warmth and light';
    } else if (key === 'wall') {
      this.camp.push({ kind: 'wall', x, y, hp: 30, broken: false });
      this.note = 'Stake wall raised — it will stop a charge';
    } else if (key === 'lean') {
      this.camp.push({ kind: 'lean', x, y });
      this.note = 'Lean-to built — press Z beside it at night to sleep';
    }
    this.noteLeft = 2.4;
    return { built: key, note: this.note };
  }

  /** Hold E beside a lit campfire to feed it a log. Returns a note when one is fed. */
  stoke(hero, held, dt) {
    const fire = this.fireWithin(hero.x, 90);
    if (!held || !fire || !fire.lit) {
      this.stokeLeft = 0;
      return null;
    }
    if (hero.pack.wood <= 0) {
      this.stokeLeft = 0;
      return null;
    }
    this.stokeLeft += dt;
    if (this.stokeLeft >= TUNE.fire.stokeSeconds) {
      this.stokeLeft = 0;
      hero.pack.wood -= 1;
      fire.fuel = Math.min(1.5, fire.fuel + TUNE.fire.stokeFuel);
      this.note = 'Fed the fire — it burns brighter';
      this.noteLeft = 1.6;
      return this.note;
    }
    return null;
  }

  /** A lit campfire within `radius` of x, or null. */
  fireWithin(x, radius) {
    for (const s of this.camp) {
      if (s.kind === 'fire' && s.lit && Math.abs(s.x - x) < radius) return s;
    }
    return null;
  }

  shelterWithin(x, radius) {
    for (const s of this.camp) {
      if (s.kind === 'lean' && Math.abs(s.x - x) < radius) return s;
    }
    return null;
  }

  /** Campfires flicker and slowly burn down; a spent fire goes dark. */
  advance(dt) {
    if (this.noteLeft > 0) this.noteLeft -= dt;
    for (const s of this.camp) {
      if (s.kind === 'fire' && s.lit) {
        s.flicker += dt * 9;
        s.fuel -= dt * TUNE.fire.burnPerSecond;
        if (s.fuel <= 0) {
          s.lit = false;
          this.note = 'A campfire burned out — rebuild it, or feed it next time';
          this.noteLeft = 2.4;
        }
      }
    }
    this.camp = this.camp.filter((s) => s.kind !== 'wall' || !s.broken);
  }

  /**
   * Sleep in the lean-to: skip to dawn, restore health, cost hunger.
   * Only at night and only beside a shelter. Returns a note or null.
   */
  sleep(hero, vale) {
    if (!vale.isNight()) return 'Too early to sleep — the sun is still up';
    const shelter = this.shelterWithin(hero.x, 90);
    if (!shelter) return 'No lean-to nearby — build one (key 4)';
    const untilDawn = 1 - vale.dayFrac();
    vale.time += untilDawn * TUNE.daySeconds;
    hero.health = Math.min(TUNE.hero.maxHealth, hero.health + 30);
    hero.hunger = Math.max(5, hero.hunger - 20);
    hero.torch = false;
    return 'You slept through the night — dawn breaks';
  }
}
