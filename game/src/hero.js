// Emberfall — the hero Ash: walking, channelling a harvest, eating,
// swinging the hatchet and carrying the pack. One job: the hero's body
// and belongings. It never draws and never decides what a beast does.

import { TUNE } from './tuning.js';
import { NODE_BERRY, NODE_CAP, NODE_PINE, NODE_STONE } from './vale.js';

export const EAT_BERRY = 'berry';
export const EAT_CAP = 'cap';
export const EAT_MEAT = 'meat';

export class Hero {
  constructor(vale) {
    this.vale = vale;
    this.reset();
  }

  reset() {
    this.x = TUNE.world.width / 2;
    this.y = this.vale.groundAt(this.x);
    this.facing = 1;
    this.health = TUNE.hero.maxHealth;
    this.hunger = TUNE.hero.maxHunger;
    this.pack = { wood: 0, stone: 0, berry: 0, cap: 0, meat: 0 };
    this.torch = false;
    this.swingLeft = 0;
    this.swingAngle = 0;
    this.channelLeft = 0;
    this.channelNode = null;
    this.invulnLeft = 0;
    this.stepPhase = 0;
    this.moving = false;
    this.sprinting = false;
    this.hurtFlash = 0;
    this.dead = false;
  }

  get width() { return TUNE.hero.width; }
  get height() { return TUNE.hero.height; }

  /** Walk left/right; sprinting is faster and hungrier. A swing commits the
   *  arms, so the hero walks slower while the hatchet is out. */
  stride(direction, sprinting, dt) {
    let speed = sprinting ? TUNE.hero.sprint : TUNE.hero.walk;
    if (this.swinging) speed *= 0.55;
    this.moving = direction !== 0;
    this.sprinting = sprinting && this.moving;
    if (direction !== 0) this.facing = direction;
    this.x = Math.max(24, Math.min(TUNE.world.width - 24, this.x + direction * speed * dt));
    this.y = this.vale.groundAt(this.x);
    if (this.moving) this.stepPhase += dt * (this.sprinting ? 13 : 9);
    if (this.swingLeft > 0) this.swingLeft -= dt;
    if (this.invulnLeft > 0) this.invulnLeft -= dt;
    if (this.hurtFlash > 0) this.hurtFlash -= dt;
  }

  /** Hunger ticks down; starving drains health. Returns true if health hit 0. */
  metabolise(dt, warm) {
    const drain = TUNE.hero.hungerDrain + (this.sprinting ? TUNE.hero.sprintDrain : 0);
    this.hunger = Math.max(0, this.hunger - drain * dt);
    if (this.hunger <= 0) {
      this.health -= TUNE.hero.starveHurt * dt;
    } else if (warm && this.health < TUNE.hero.maxHealth) {
      this.health = Math.min(TUNE.hero.maxHealth, this.health + TUNE.hero.firesideHeal * dt);
    }
    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
      return true;
    }
    return false;
  }

  /** Hold E beside a node to channel one yield out of it. Returns the yield when done. */
  channel(node, held, dt) {
    if (!held || !node || node.taken || node.yield <= 0) {
      this.channelLeft = 0;
      this.channelNode = null;
      return null;
    }
    if (this.channelNode !== node) {
      this.channelNode = node;
      this.channelLeft = 0;
    }
    this.channelLeft += dt;
    if (this.channelLeft >= TUNE.hero.channelSeconds) {
      this.channelLeft = 0;
      this.channelNode = null;
      node.yield -= 1;
      if (node.yield <= 0) {
        node.taken = true;
        node.regrow = TUNE.harvest.regrowSeconds;
      }
      return { kind: node.kind, amount: 1 };
    }
    return null;
  }

  stash(kind, amount) {
    if (kind === NODE_PINE) this.pack.wood += amount;
    else if (kind === NODE_STONE) this.pack.stone += amount;
    else if (kind === NODE_BERRY) this.pack.berry += amount;
    else if (kind === NODE_CAP) this.pack.cap += amount;
    else if (kind === 'meat') this.pack.meat += amount;
  }

  /** Eat from the pack. Returns a note for the HUD, or null when nothing to eat. */
  eat(kind, dice) {
    if (kind === EAT_BERRY && this.pack.berry > 0) {
      this.pack.berry -= 1;
      this.hunger = Math.min(TUNE.hero.maxHunger, this.hunger + TUNE.food.berryHunger);
      return 'Ate a sunberry (+hunger)';
    }
    if (kind === EAT_CAP && this.pack.cap > 0) {
      this.pack.cap -= 1;
      if (dice.maybe(TUNE.food.capBitterChance)) {
        this.health = Math.max(1, this.health - TUNE.food.capBitterHurt);
        this.hurtFlash = 0.6;
        return 'Bitter cap! It stung (-health)';
      }
      this.hunger = Math.min(TUNE.hero.maxHunger, this.hunger + TUNE.food.capHunger);
      return 'Ate a pale cap (+hunger)';
    }
    if (kind === EAT_MEAT && this.pack.meat > 0) {
      this.pack.meat -= 1;
      this.hunger = Math.min(TUNE.hero.maxHunger, this.hunger + TUNE.food.meatHunger);
      this.health = Math.min(TUNE.hero.maxHealth, this.health + TUNE.food.meatHeal);
      return 'Ate roast haunch (+hunger, +health)';
    }
    return null;
  }

  /** Swing the hatchet toward `angle` (radians, world space). */
  strike(angle) {
    if (this.swingLeft > 0) return false;
    this.swingLeft = TUNE.hero.swingSeconds;
    this.swingAngle = angle;
    return true;
  }

  get swinging() {
    return this.swingLeft > 0;
  }

  /** Damage from a beast; brief invulnerability stops double hits. */
  wound(damage) {
    if (this.invulnLeft > 0 || this.dead) return false;
    this.health = Math.max(0, this.health - damage);
    this.invulnLeft = TUNE.hero.hurtGrace;
    this.hurtFlash = 0.5;
    if (this.health <= 0) this.dead = true;
    return true;
  }

  /** Everything in the pack, counted together. */
  packTotal() {
    const p = this.pack;
    return p.wood + p.stone + p.berry + p.cap + p.meat;
  }
}
