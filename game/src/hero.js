// Emberfall — the hero Ash: walking, channelling a harvest, eating,
// swinging the hatchet and carrying the satchel. One purpose: the hero's body
// and belongings. It never draws and never decides what a beast does.

import { TUNE } from './tuning.js';
import { KIND_BERRY, KIND_CAP, KIND_PINE, KIND_STONE } from './vale.js';

export const FOOD_BERRY = 'berry';
export const FOOD_CAP = 'cap';
export const FOOD_MEAT = 'meat';

export class Hero {
  constructor(valley) {
    this.valley = valley;
    this.restart();
  }

  restart() {
    this.x = TUNE.world.width / 2;
    this.y = this.valley.groundHeight(this.x);
    this.heading = 1;
    this.hp = TUNE.hero.maxHealth;
    this.appetite = TUNE.hero.maxHunger;
    this.satchel = { wood: 0, stone: 0, berry: 0, cap: 0, meat: 0 };
    this.hasTorch = false;
    this.swingTime = 0;
    this.swingArc = 0;
    this.focusTime = 0;
    this.focusNode = null;
    this.graceLeft = 0;
    this.stepCycle = 0;
    this.isMoving = false;
    this.isSprinting = false;
    this.painFlash = 0;
    this.isDead = false;
  }

  get width() { return TUNE.hero.width; }
  get height() { return TUNE.hero.height; }

  /** Walk left/right; sprinting is faster and hungrier. A swing commits the
   *  arms, so the hero walks slower while the hatchet is out. */
  walk(direction, sprinting, dt) {
    let pace = sprinting ? TUNE.hero.sprint : TUNE.hero.walk;
    if (this.isSwinging) pace *= 0.55;
    this.isMoving = direction !== 0;
    this.isSprinting = sprinting && this.isMoving;
    if (direction !== 0) this.heading = direction;
    this.x = Math.max(24, Math.min(TUNE.world.width - 24, this.x + direction * pace * dt));
    this.y = this.valley.groundHeight(this.x);
    if (this.isMoving) this.stepCycle += dt * (this.isSprinting ? 13 : 9);
    if (this.swingTime > 0) this.swingTime -= dt;
    if (this.graceLeft > 0) this.graceLeft -= dt;
    if (this.painFlash > 0) this.painFlash -= dt;
  }

  /** Hunger ticks down; starving drains health. Returns true if health hit 0. */
  burnEnergy(dt, warm) {
    const loss = TUNE.hero.hungerDrain + (this.isSprinting ? TUNE.hero.sprintDrain : 0);
    this.appetite = Math.max(0, this.appetite - loss * dt);
    if (this.appetite <= 0) {
      this.hp -= TUNE.hero.starveHurt * dt;
    } else if (warm && this.hp < TUNE.hero.maxHealth) {
      this.hp = Math.min(TUNE.hero.maxHealth, this.hp + TUNE.hero.firesideHeal * dt);
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.isDead = true;
      return true;
    }
    return false;
  }

  /** Hold E beside a node to channel one yield out of it. Returns the yield when done. */
  harvest(node, held, dt) {
    if (!held || !node || node.stripped || node.stock <= 0) {
      this.focusTime = 0;
      this.focusNode = null;
      return null;
    }
    if (this.focusNode !== node) {
      this.focusNode = node;
      this.focusTime = 0;
    }
    this.focusTime += dt;
    if (this.focusTime >= TUNE.hero.channelSeconds) {
      this.focusTime = 0;
      this.focusNode = null;
      node.stock -= 1;
      if (node.stock <= 0) {
        node.stripped = true;
        node.regrowIn = TUNE.harvest.regrowSeconds;
      }
      return { kind: node.kind, amount: 1 };
    }
    return null;
  }

  store(kind, amount) {
    if (kind === KIND_PINE) this.satchel.wood += amount;
    else if (kind === KIND_STONE) this.satchel.stone += amount;
    else if (kind === KIND_BERRY) this.satchel.berry += amount;
    else if (kind === KIND_CAP) this.satchel.cap += amount;
    else if (kind === 'meat') this.satchel.meat += amount;
  }

  /** Eat from the satchel. Returns a note for the HUD, or null when nothing to eat. */
  consume(kind, dice) {
    if (kind === FOOD_BERRY && this.satchel.berry > 0) {
      this.satchel.berry -= 1;
      this.appetite = Math.min(TUNE.hero.maxHunger, this.appetite + TUNE.food.berryHunger);
      return 'Ate a sunberry (+hunger)';
    }
    if (kind === FOOD_CAP && this.satchel.cap > 0) {
      this.satchel.cap -= 1;
      if (dice.chance(TUNE.food.capBitterChance)) {
        this.hp = Math.max(1, this.hp - TUNE.food.capBitterHurt);
        this.painFlash = 0.6;
        return 'Bitter cap! It stung (-health)';
      }
      this.appetite = Math.min(TUNE.hero.maxHunger, this.appetite + TUNE.food.capHunger);
      return 'Ate a pale cap (+hunger)';
    }
    if (kind === FOOD_MEAT && this.satchel.meat > 0) {
      this.satchel.meat -= 1;
      this.appetite = Math.min(TUNE.hero.maxHunger, this.appetite + TUNE.food.meatHunger);
      this.hp = Math.min(TUNE.hero.maxHealth, this.hp + TUNE.food.meatHeal);
      return 'Ate roast haunch (+hunger, +health)';
    }
    return null;
  }

  /** Swing the hatchet toward `angle` (radians, world space). */
  swing(angle) {
    if (this.swingTime > 0) return false;
    this.swingTime = TUNE.hero.swingSeconds;
    this.swingArc = angle;
    return true;
  }

  get isSwinging() {
    return this.swingTime > 0;
  }

  /** Damage from a beast; brief invulnerability stops double hits. */
  hurt(damage) {
    if (this.graceLeft > 0 || this.isDead) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.graceLeft = TUNE.hero.hurtGrace;
    this.painFlash = 0.5;
    if (this.hp <= 0) this.isDead = true;
    return true;
  }

  /** Everything in the satchel, counted together. */
  satchelTotal() {
    const bag = this.satchel;
    return bag.wood + bag.stone + bag.berry + bag.cap + bag.meat;
  }
}
