// Emberfall — crafting and building: recipes, the structures they raise
// (campfire, stake wall, lean-to), feeding the fire, and sleeping through
// the night. One purpose: turn the satchel's contents into things that answer
// the dark.

import { RECIPES, TUNE } from './tuning.js';

export const RECIPE_ORDER = RECIPES.map((r) => r.key);

function costLabel(recipe) {
  const chunks = [`${recipe.cost.wood} wood`];
  if (recipe.cost.stone) chunks.push(`${recipe.cost.stone} stone`);
  if (recipe.cost.cap) chunks.push('1 pale cap');
  return chunks.join(' · ');
}

export class Builder {
  constructor(valley) {
    this.valley = valley;
    /** Structures standing in the valley: { kind, x, y, ... }. */
    this.structures = [];
    this.isPanelOpen = false;
    this.notice = '';
    this.noticeLeft = 0;
    this.feedTime = 0;
  }

  restart() {
    this.structures = [];
    this.isPanelOpen = false;
    this.notice = '';
    this.noticeLeft = 0;
    this.feedTime = 0;
  }

  findRecipe(key) {
    return RECIPES.find((r) => r.key === key);
  }

  canAfford(ash, key) {
    const recipe = this.findRecipe(key);
    if (!recipe) return false;
    return ash.satchel.wood >= (recipe.cost.wood || 0)
      && ash.satchel.stone >= (recipe.cost.stone || 0)
      && ash.satchel.cap >= (recipe.cost.cap || 0);
  }

  /** Try to build `key` at the hero's feet. Returns a note, or { built } on success. */
  raise(ash, key) {
    const recipe = this.findRecipe(key);
    if (!recipe) return null;
    if (!this.canAfford(ash, key)) {
      this.notice = `Need ${costLabel(recipe)} — gather more`;
      this.noticeLeft = 2.4;
      return this.notice;
    }
    if (key === 'torch') {
      ash.satchel.wood -= recipe.cost.wood;
      ash.satchel.cap -= recipe.cost.cap;
      ash.hasTorch = true;
      this.notice = 'Torch lit — its light keeps wolves back';
      this.noticeLeft = 2.4;
      return { built: 'torch', note: this.notice };
    }
    ash.satchel.wood -= recipe.cost.wood || 0;
    ash.satchel.stone -= recipe.cost.stone || 0;
    const x = ash.x + ash.heading * 56;
    const y = this.valley.groundHeight(x);
    if (key === 'fire') {
      this.structures.push({ kind: 'fire', x, y, isLit: true, fuelLeft: 1, flickerPhase: 0 });
      this.notice = 'Campfire built — warmth and light';
    } else if (key === 'wall') {
      this.structures.push({ kind: 'wall', x, y, durability: 30, isBroken: false });
      this.notice = 'Stake wall raised — it will stop a charge';
    } else if (key === 'lean') {
      this.structures.push({ kind: 'lean', x, y });
      this.notice = 'Lean-to built — press Z beside it at night to sleep';
    }
    this.noticeLeft = 2.4;
    return { built: key, note: this.notice };
  }

  /** Hold E beside a lit campfire to feed it a log. Returns a note when one is fed. */
  feed(ash, held, dt) {
    const hearth = this.fireNear(ash.x, 90);
    if (!held || !hearth || !hearth.isLit) {
      this.feedTime = 0;
      return null;
    }
    if (ash.satchel.wood <= 0) {
      this.feedTime = 0;
      return null;
    }
    this.feedTime += dt;
    if (this.feedTime >= TUNE.fire.stokeSeconds) {
      this.feedTime = 0;
      ash.satchel.wood -= 1;
      hearth.fuelLeft = Math.min(1.5, hearth.fuelLeft + TUNE.fire.stokeFuel);
      this.notice = 'Fed the fire — it burns brighter';
      this.noticeLeft = 1.6;
      return this.notice;
    }
    return null;
  }

  /** A lit campfire within `radius` of x, or null. */
  fireNear(x, radius) {
    for (const structure of this.structures) {
      if (structure.kind === 'fire' && structure.isLit && Math.abs(structure.x - x) < radius) return structure;
    }
    return null;
  }

  shelterNear(x, radius) {
    for (const structure of this.structures) {
      if (structure.kind === 'lean' && Math.abs(structure.x - x) < radius) return structure;
    }
    return null;
  }

  /** Campfires flicker and slowly burn down; a spent fire goes dark. */
  age(dt) {
    if (this.noticeLeft > 0) this.noticeLeft -= dt;
    for (const structure of this.structures) {
      if (structure.kind === 'fire' && structure.isLit) {
        structure.flickerPhase += dt * 9;
        structure.fuelLeft -= dt * TUNE.fire.burnPerSecond;
        if (structure.fuelLeft <= 0) {
          structure.isLit = false;
          this.notice = 'A campfire burned out — rebuild it, or feed it next time';
          this.noticeLeft = 2.4;
        }
      }
    }
    this.structures = this.structures.filter((structure) => structure.kind !== 'wall' || !structure.isBroken);
  }

  /**
   * Sleep in the lean-to: skip to dawn, restore health, cost hunger.
   * Only at night and only beside a shelter. Returns a note or null.
   */
  rest(ash, valley) {
    if (!valley.nightNow()) return 'Too early to sleep — the sun is still up';
    const shelter = this.shelterNear(ash.x, 90);
    if (!shelter) return 'No lean-to nearby — build one (key 4)';
    const untilDawn = 1 - valley.dayFraction();
    valley.time += untilDawn * TUNE.daySeconds;
    ash.hp = Math.min(TUNE.hero.maxHealth, ash.hp + 30);
    ash.appetite = Math.max(5, ash.appetite - 20);
    ash.hasTorch = false;
    return 'You slept through the night — dawn breaks';
  }
}
