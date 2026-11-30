// Emberfall — the valley's threats: gloomwolves that hunt by night and
// thornboars that charge by day. One job: beast brains — where they go,
// when they strike, what scares them off. They never draw and never touch
// the hero's pack.

import { TUNE } from './tuning.js';

export const BEAST_WOLF = 'wolf';
export const BEAST_BOAR = 'boar';

function gap(a, b) {
  return Math.abs(a - b);
}

class Beast {
  constructor(kind, x, y, health) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.health = health;
    this.facing = -1;
    this.attackLeft = 0;
    this.hurtLeft = 0;
    this.runPhase = 0;
    this.state = 'graze';
    this.stateLeft = 0;
    this.dead = false;
    this.deathLeft = 0;
    this.starving = false;
    this.lunge = null;
  }
}

export class BeastPack {
  constructor(vale, dice) {
    this.vale = vale;
    this.dice = dice;
    this.list = [];
    this.wolfTimer = 0;
    this.boarTimer = 6;
  }

  reset() {
    this.list = [];
    this.wolfTimer = 0;
    this.boarTimer = 6;
  }

  spawnWolf(x, starving) {
    const wolf = new Beast(BEAST_WOLF, x, this.vale.groundAt(x), TUNE.wolf.health);
    wolf.starving = starving;
    wolf.state = 'hunt';
    this.list.push(wolf);
    return wolf;
  }

  spawnBoar(x) {
    const boar = new Beast(BEAST_BOAR, x, this.vale.groundAt(x), TUNE.boar.health);
    boar.state = 'graze';
    boar.stateLeft = this.dice.between(2, 5);
    this.list.push(boar);
    return boar;
  }

  /** Night spawns wolves at the world's edges; day keeps a few boars about. */
  advance(dt, hero, camp, night) {
    if (night) {
      this.wolfTimer -= dt;
      const wanted = 1 + Math.floor(this.vale.day / 2);
      const wolves = this.list.filter((b) => b.kind === BEAST_WOLF && !b.dead).length;
      if (this.wolfTimer <= 0 && wolves < wanted) {
        const side = this.dice.maybe(0.5) ? 60 : TUNE.world.width - 60;
        const x = Math.max(40, Math.min(TUNE.world.width - 40, side + this.dice.between(-120, 120)));
        this.spawnWolf(x, this.vale.day >= 3);
        this.wolfTimer = this.dice.between(6, 11);
      }
    } else {
      this.boarTimer -= dt;
      const boars = this.list.filter((b) => b.kind === BEAST_BOAR && !b.dead).length;
      if (this.boarTimer <= 0 && boars < 3) {
        const x = Math.max(80, Math.min(TUNE.world.width - 80, hero.x + this.dice.pickOne([-1, 1]) * this.dice.between(500, 900)));
        this.spawnBoar(x);
        this.boarTimer = this.dice.between(9, 15);
      }
    }

    for (const beast of this.list) {
      if (beast.dead) {
        // A slain beast lingers a breath, then fades from the valley.
        beast.deathLeft -= dt;
        continue;
      }
      if (beast.attackLeft > 0) beast.attackLeft -= dt;
      if (beast.hurtLeft > 0) beast.hurtLeft -= dt;
      if (beast.kind === BEAST_WOLF) this._huntWolf(beast, dt, hero, camp);
      else this._grazeBoar(beast, dt, hero, camp);
      beast.y = this.vale.groundAt(beast.x);
    }
    // Dawn sends the wolves home: a wolf still hunting in daylight flees
    // and leaves the valley once it is far from the hero.
    if (!night) {
      for (const beast of this.list) {
        if (beast.kind === BEAST_WOLF && !beast.dead && beast.state !== 'flee') {
          beast.state = 'flee';
          beast.stateLeft = 6;
        }
      }
    }
    this.list = this.list.filter((b) => (!b.dead || b.deathLeft > 0)
      && !(b.kind === BEAST_WOLF && b.state === 'flee' && Math.abs(b.x - hero.x) > 1100));
  }

  /** Is `x` inside any lit campfire's glow? Wolves fear that light. */
  _inFirelight(x, camp) {
    for (const s of camp) {
      if (s.kind === 'fire' && s.lit && Math.abs(s.x - x) < TUNE.wolf.fireFear) return s;
    }
    return null;
  }

  _huntWolf(wolf, dt, hero, camp) {
    const d = hero.x - wolf.x;
    const ad = Math.abs(d);
    const fire = this._inFirelight(wolf.x, camp);
    const torchScare = hero.torch && ad < TUNE.wolf.torchScare;
    wolf.facing = d >= 0 ? 1 : -1;

    if (wolf.state === 'flee') {
      wolf.x += -wolf.facing * TUNE.wolf.speed * 1.15 * dt;
      wolf.runPhase += dt * 14;
      wolf.stateLeft -= dt;
      if (wolf.stateLeft <= 0) wolf.state = 'hunt';
      return;
    }

    // A wolf will not step into firelight unless it is starving (night 3+).
    if (fire && !wolf.starving) {
      wolf.state = 'circle';
      wolf.x += (fire.x > wolf.x ? -1 : 1) * TUNE.wolf.speed * 0.45 * dt;
      wolf.runPhase += dt * 8;
      return;
    }
    if (torchScare) {
      wolf.x += -wolf.facing * TUNE.wolf.speed * 0.5 * dt;
      wolf.runPhase += dt * 9;
      return;
    }

    const speed = wolf.starving ? TUNE.wolf.starvingSpeed : TUNE.wolf.speed;
    if (ad > 34) {
      wolf.x += Math.sign(d) * speed * dt;
      wolf.runPhase += dt * 13;
    }
    if (ad < 46 && wolf.attackLeft <= 0 && !hero.dead) {
      wolf.attackLeft = TUNE.wolf.attackWait;
      wolf.lunge = { left: 0.35 };
      if (hero.wound(TUNE.wolf.damage)) wolf.struck = true;
    }
  }

  _grazeBoar(boar, dt, hero, camp) {
    const d = hero.x - boar.x;
    const ad = Math.abs(d);
    boar.facing = d >= 0 ? 1 : -1;

    if (boar.state === 'flee') {
      boar.x += -boar.facing * TUNE.boar.grazeSpeed * 2 * dt;
      boar.runPhase += dt * 10;
      boar.stateLeft -= dt;
      if (boar.stateLeft <= 0) boar.state = 'graze';
      return;
    }
    if (boar.state === 'charge') {
      // A stake wall stops a charge cold — the boar batters it instead.
      const wall = camp.find((s) => s.kind === 'wall' && !s.broken && Math.abs(s.x - boar.x) < 46);
      if (wall) {
        wall.hp -= 14 * dt;
        if (wall.hp <= 0) wall.broken = true;
        boar.state = 'graze';
        boar.stateLeft = 2;
        return;
      }
      boar.x += boar.facing * TUNE.boar.chargeSpeed * dt;
      boar.runPhase += dt * 16;
      if (ad < 44 && boar.attackLeft <= 0 && !hero.dead) {
        boar.attackLeft = TUNE.boar.attackWait;
        hero.wound(TUNE.boar.damage);
        boar.state = 'graze';
        boar.stateLeft = 2.5;
      }
      if (ad > 420) {
        boar.state = 'graze';
        boar.stateLeft = 2;
      }
      return;
    }

    // Grazing: drift, pause, and charge when the hero comes close.
    boar.stateLeft -= dt;
    if (boar.stateLeft <= 0) {
      boar.stateLeft = this.dice.between(2, 5);
      boar.facing = this.dice.maybe(0.5) ? -1 : 1;
    }
    boar.x += boar.facing * TUNE.boar.grazeSpeed * dt * 0.4;
    boar.runPhase += dt * 5;
    if (ad < TUNE.boar.chargeTrigger && !hero.dead) {
      boar.state = 'charge';
      boar.facing = d >= 0 ? 1 : -1;
    }
  }

  /**
   * The hero's hatchet swing. Returns the beasts it hit (for score, drops
   * and sound) — a swing only lands while the blade is out.
   */
  hatchetHit(hero) {
    const hits = [];
    if (!hero.swinging) return hits;
    const reach = TUNE.hero.swingReach;
    const cx = hero.x + hero.facing * 44;
    for (const beast of this.list) {
      if (beast.dead || beast.hurtLeft > 0) continue;
      if (Math.abs(beast.x - cx) < reach && Math.abs(beast.y - hero.y) < 70) {
        beast.health -= 1;
        beast.hurtLeft = 0.35;
        beast.x += hero.facing * 26;
        if (beast.health <= 0) {
          beast.dead = true;
          beast.deathLeft = 0.8;
          hits.push({ beast, killed: true });
        } else {
          beast.state = 'flee';
          beast.stateLeft = 1.1;
          hits.push({ beast, killed: false });
        }
      }
    }
    return hits;
  }

  /** Beasts still standing, nearest first — what the camera should show. */
  nearestThreat(x, radius) {
    return this.list
      .filter((b) => !b.dead && gap(b.x, x) < radius)
      .sort((a, b) => gap(a.x, x) - gap(b.x, x));
  }
}
