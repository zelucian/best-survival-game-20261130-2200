// Emberfall — the valley's threats: gloomwolves that hunt by night and
// thornboars that charge by day. One purpose: beast brains — where they go,
// when they strike, what scares them off. They never draw and never touch
// the hero's satchel.

import { TUNE } from './tuning.js';

export const KIND_WOLF = 'wolf';
export const KIND_BOAR = 'boar';

function dist(a, b) {
  return Math.abs(a - b);
}

class Creature {
  constructor(kind, x, y, health) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.health = health;
    this.heading = -1;
    this.attackWait = 0;
    this.hurtTime = 0;
    this.gaitPhase = 0;
    this.mood = 'graze';
    this.moodTime = 0;
    this.isDead = false;
    this.fadeLeft = 0;
    this.famished = false;
    this.pounce = null;
  }
}

export class BeastPack {
  constructor(valley, rng) {
    this.valley = valley;
    this.rng = rng;
    this.list = [];
    this.wolfTimer = 0;
    this.boarTimer = 6;
  }

  restart() {
    this.list = [];
    this.wolfTimer = 0;
    this.boarTimer = 6;
  }

  releaseWolf(x, famished) {
    const newWolf = new Creature(KIND_WOLF, x, this.valley.groundHeight(x), TUNE.wolf.health);
    newWolf.famished = famished;
    newWolf.mood = 'hunt';
    this.list.push(newWolf);
    return newWolf;
  }

  releaseBoar(x) {
    const newBoar = new Creature(KIND_BOAR, x, this.valley.groundHeight(x), TUNE.boar.health);
    newBoar.mood = 'graze';
    newBoar.moodTime = this.rng.range(2, 5);
    this.list.push(newBoar);
    return newBoar;
  }

  /** Night spawns wolves at the world's edges; day keeps a few boars about. */
  advance(dt, ash, structures, night) {
    if (night) {
      this.wolfTimer -= dt;
      const target = 1 + Math.floor(this.valley.day / 2);
      const wolfCount = this.list.filter((b) => b.kind === KIND_WOLF && !b.isDead).length;
      if (this.wolfTimer <= 0 && wolfCount < target) {
        const edge = this.rng.chance(0.5) ? 60 : TUNE.world.width - 60;
        const spawnX = Math.max(40, Math.min(TUNE.world.width - 40, edge + this.rng.range(-120, 120)));
        this.releaseWolf(spawnX, this.valley.day >= 3);
        this.wolfTimer = this.rng.range(6, 11);
      }
    } else {
      this.boarTimer -= dt;
      const boarCount = this.list.filter((b) => b.kind === KIND_BOAR && !b.isDead).length;
      if (this.boarTimer <= 0 && boarCount < 3) {
        const spawnX = Math.max(80, Math.min(TUNE.world.width - 80, ash.x + this.rng.pick([-1, 1]) * this.rng.range(500, 900)));
        this.releaseBoar(spawnX);
        this.boarTimer = this.rng.range(9, 15);
      }
    }

    for (const creature of this.list) {
      if (creature.isDead) {
        // A slain beast lingers a breath, then fades from the valley.
        creature.fadeLeft -= dt;
        continue;
      }
      if (creature.attackWait > 0) creature.attackWait -= dt;
      if (creature.hurtTime > 0) creature.hurtTime -= dt;
      if (creature.kind === KIND_WOLF) this._wolfHunt(creature, dt, ash, structures);
      else this._boarGraze(creature, dt, ash, structures);
      creature.y = this.valley.groundHeight(creature.x);
    }
    // Dawn sends the wolves home: a wolf still hunting in daylight flees
    // and leaves the valley once it is far from the hero.
    if (!night) {
      for (const creature of this.list) {
        if (creature.kind === KIND_WOLF && !creature.isDead && creature.mood !== 'flee') {
          creature.mood = 'flee';
          creature.moodTime = 6;
        }
      }
    }
    this.list = this.list.filter((b) => (!b.isDead || b.fadeLeft > 0)
      && !(b.kind === KIND_WOLF && b.mood === 'flee' && Math.abs(b.x - ash.x) > 1100));
  }

  /** Is `x` inside any lit campfire's glow? Wolves fear that light. */
  _nearFirelight(x, structures) {
    for (const structure of structures) {
      if (structure.kind === 'fire' && structure.isLit && Math.abs(structure.x - x) < TUNE.wolf.fireFear) return structure;
    }
    return null;
  }

  _wolfHunt(wolf, dt, ash, structures) {
    const dx = ash.x - wolf.x;
    const absDx = Math.abs(dx);
    const fireNear = this._nearFirelight(wolf.x, structures);
    const torchFear = ash.hasTorch && absDx < TUNE.wolf.torchScare;
    wolf.heading = dx >= 0 ? 1 : -1;

    if (wolf.mood === 'flee') {
      wolf.x += -wolf.heading * TUNE.wolf.speed * 1.15 * dt;
      wolf.gaitPhase += dt * 14;
      wolf.moodTime -= dt;
      if (wolf.moodTime <= 0) wolf.mood = 'hunt';
      return;
    }

    // A wolf will not step into firelight unless it is starving (night 3+).
    if (fireNear && !wolf.famished) {
      wolf.mood = 'circle';
      wolf.x += (fireNear.x > wolf.x ? -1 : 1) * TUNE.wolf.speed * 0.45 * dt;
      wolf.gaitPhase += dt * 8;
      return;
    }
    if (torchFear) {
      wolf.x += -wolf.heading * TUNE.wolf.speed * 0.5 * dt;
      wolf.gaitPhase += dt * 9;
      return;
    }

    const chaseSpeed = wolf.famished ? TUNE.wolf.starvingSpeed : TUNE.wolf.speed;
    if (absDx > 34) {
      wolf.x += Math.sign(dx) * chaseSpeed * dt;
      wolf.gaitPhase += dt * 13;
    }
    if (absDx < 46 && wolf.attackWait <= 0 && !ash.isDead) {
      wolf.attackWait = TUNE.wolf.attackWait;
      wolf.pounce = { left: 0.35 };
      if (ash.hurt(TUNE.wolf.damage)) wolf.landedHit = true;
    }
  }

  _boarGraze(boar, dt, ash, structures) {
    const dx = ash.x - boar.x;
    const absDx = Math.abs(dx);
    boar.heading = dx >= 0 ? 1 : -1;

    if (boar.mood === 'flee') {
      boar.x += -boar.heading * TUNE.boar.grazeSpeed * 2 * dt;
      boar.gaitPhase += dt * 10;
      boar.moodTime -= dt;
      if (boar.moodTime <= 0) boar.mood = 'graze';
      return;
    }
    if (boar.mood === 'charge') {
      // A stake wall stops a charge cold — the boar batters it instead.
      const wall = structures.find((structure) => structure.kind === 'wall' && !structure.isBroken && Math.abs(structure.x - boar.x) < 46);
      if (wall) {
        wall.durability -= 14 * dt;
        if (wall.durability <= 0) wall.isBroken = true;
        boar.mood = 'graze';
        boar.moodTime = 2;
        return;
      }
      boar.x += boar.heading * TUNE.boar.chargeSpeed * dt;
      boar.gaitPhase += dt * 16;
      if (absDx < 44 && boar.attackWait <= 0 && !ash.isDead) {
        boar.attackWait = TUNE.boar.attackWait;
        ash.hurt(TUNE.boar.damage);
        boar.mood = 'graze';
        boar.moodTime = 2.5;
      }
      if (absDx > 420) {
        boar.mood = 'graze';
        boar.moodTime = 2;
      }
      return;
    }

    // Grazing: drift, pause, and charge when the hero comes close.
    boar.moodTime -= dt;
    if (boar.moodTime <= 0) {
      boar.moodTime = this.rng.range(2, 5);
      boar.heading = this.rng.chance(0.5) ? -1 : 1;
    }
    boar.x += boar.heading * TUNE.boar.grazeSpeed * dt * 0.4;
    boar.gaitPhase += dt * 5;
    if (absDx < TUNE.boar.chargeTrigger && !ash.isDead) {
      boar.mood = 'charge';
      boar.heading = dx >= 0 ? 1 : -1;
    }
  }

  /**
   * The hero's hatchet swing. Returns the beasts it hit (for score, drops
   * and sound) — a swing only lands while the blade is out.
   */
  hatchetHits(ash) {
    const landed = [];
    if (!ash.isSwinging) return landed;
    const swingReach = TUNE.hero.swingReach;
    const bladeX = ash.x + ash.heading * 44;
    for (const creature of this.list) {
      if (creature.isDead || creature.hurtTime > 0) continue;
      if (Math.abs(creature.x - bladeX) < swingReach && Math.abs(creature.y - ash.y) < 70) {
        creature.health -= 1;
        creature.hurtTime = 0.35;
        creature.x += ash.heading * 26;
        if (creature.health <= 0) {
          creature.isDead = true;
          creature.fadeLeft = 0.8;
          landed.push({ beast: creature, killed: true });
        } else {
          creature.mood = 'flee';
          creature.moodTime = 1.1;
          landed.push({ beast: creature, killed: false });
        }
      }
    }
    return landed;
  }

  /** Beasts still standing, nearest first — what the camera should show. */
  closestThreat(x, radius) {
    return this.list
      .filter((b) => !b.isDead && dist(b.x, x) < radius)
      .sort((a, b) => dist(a.x, x) - dist(b.x, x));
  }
}
