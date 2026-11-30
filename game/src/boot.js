// Emberfall — Survive the Ashen Vale. Boot and the one loop.
// One job: own the state machine (title / play / paused / over / won) and
// wire the vale, the hero, the beasts and the builder together.
// Fixed 1/60 s steps; the painter draws what is there.
//
// ?seed=N fixes the valley. ?shot=day|night|craft|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { SCREEN, TUNE } from './tuning.js';
import { Dice } from './dice.js';
import { Vale } from './vale.js';
import { Hero, EAT_BERRY, EAT_CAP, EAT_MEAT } from './hero.js';
import { BeastPack, BEAST_BOAR, BEAST_WOLF } from './beasts.js';
import { Builder, RECIPE_KEYS } from './build.js';
import { SoundBank } from './sounds.js';
import { ACT_CONFIRM, ACT_MUTE, ACT_PANEL, ACT_PAUSE, ACT_SLEEP, ACT_SWING, Keys } from './keys.js';
import { createPainter } from './painter.js';
import { stageScene } from './stage.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

export class EmberfallGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.dice = new Dice(seed);
    this.vale = new Vale(this.dice, seed);
    this.hero = new Hero(this.vale);
    this.beasts = new BeastPack(this.vale, this.dice);
    this.builder = new Builder(this.vale);
    this.sounds = new SoundBank();
    this.painter = createPainter(canvas);
    this.keys = new Keys(canvas);
    this.screen = SCREEN.title;
    this.score = 0;
    this.best = 0;
    this.floaters = [];
    this.banner = null;
    this.time = 0;
    this.frozen = false;
    this.cameraX = 0;
    this.nearestNode = null;
    this.nightsSurvived = 0;
    this.gathered = 0;
    this.built = 0;
    this.repelled = 0;
    this.deathCause = '';
    this._wasNight = false;
    this.pendingSwing = false;
    window.__game = this;
    if (shot) stageScene(this, shot);
  }

  begin() {
    this.dice = new Dice((Date.now() % 100000) || 7);
    this.vale = new Vale(this.dice, (Date.now() % 100000) || 7);
    this.hero = new Hero(this.vale);
    this.beasts = new BeastPack(this.vale, this.dice);
    this.builder = new Builder(this.vale);
    this.score = 0;
    this.floaters = [];
    this.banner = null;
    this.time = 0;
    this.nightsSurvived = 0;
    this.gathered = 0;
    this.built = 0;
    this.repelled = 0;
    this.deathCause = '';
    this._wasNight = false;
    this.screen = SCREEN.play;
    this.frozen = false;
    this.showBanner('DAY 1 — GATHER BEFORE DUSK', 'Wood, stone, berries. Build a fire before night.', 3.2);
    if (this.sounds.ensure()) this.sounds.dawnSfx();
  }

  showBanner(text, sub, life) {
    this.banner = { text, sub: sub || '', life: life || 2.4 };
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 1.1 });
  }

  finish(won, cause) {
    this.screen = won ? SCREEN.won : SCREEN.over;
    this.deathCause = cause || '';
    this.best = Math.max(this.best, this.score);
    try {
      window.localStorage.setItem(TUNE.bestKey, String(this.best));
    } catch {
      // Storage can be off: the best score then lasts this visit only.
    }
    if (won) this.sounds.winSfx();
    else this.sounds.loseSfx();
  }

  /** One fixed step of the live game. */
  tick(dt) {
    const vale = this.vale;
    const hero = this.hero;
    this.time += dt;

    const dawn = vale.advance(dt);
    const night = vale.isNight();
    if (dawn) {
      this.nightsSurvived += 1;
      this.score += TUNE.score.dawn + TUNE.score.nightSurvived;
      if (this.nightsSurvived >= TUNE.nightsToWin) {
        // Surviving the fifth night is the win: a rescue bonus on top.
        this.score += TUNE.score.rescue;
        this.finish(true);
        return;
      }
      this.showBanner(`DAY ${vale.day} — YOU SURVIVED THE NIGHT`, 'Gather, repair, eat. The next night is hungrier.', 3.2);
      this.sounds.dawnSfx();
    }
    if (night && !this._wasNight) {
      this.showBanner(`NIGHT ${vale.day} — THE GLOOMWOLVES WAKE`, 'Stay in the firelight. Your torch keeps them back.', 3);
      this.sounds.howl();
    }
    this._wasNight = night;
    if (vale.weather === 'rain' && this.dice.maybe(0.001)) this.sounds.thunderSfx();

    // Movement, harvesting and feeding the fire. Standing right at a lit
    // campfire, the same held key feeds it a log instead of harvesting —
    // otherwise a node beside the fire would make feeding unreachable.
    const direction = this.keys.moveDir();
    const sprinting = this.keys.sprinting();
    hero.stride(direction, sprinting, dt);
    this.nearestNode = vale.nearestHarvest(hero.x, 70);
    const fireNear = this.builder.fireWithin(hero.x, 60);
    if (fireNear && fireNear.lit) {
      const fed = this.builder.stoke(hero, this.keys.gatherHeld(), dt);
      if (fed) this.sounds.craft();
      hero.channel(null, false, dt);
    } else {
      const yield_ = hero.channel(this.nearestNode, this.keys.gatherHeld(), dt);
      if (yield_) {
        hero.stash(yield_.kind, yield_.amount);
        this.gathered += yield_.amount;
        this.score += TUNE.score.gather;
        const label = yield_.kind === 'pine' ? '+1 Wood' : yield_.kind === 'stone' ? '+1 Stone' : yield_.kind === 'berry' ? '+1 Sunberry' : '+1 Pale cap';
        this.addFloater(hero.x, hero.y - 110, label, '#ffd23d');
        this.sounds.chop();
      }
    }

    // Hatchet swing. handleActions() banks the tap (it consumes the queue
    // once a frame); the step spends it, so a swing is never lost between
    // the two, however many fixed steps a frame runs.
    if (this.pendingSwing) {
      this.pendingSwing = false;
      if (hero.strike(hero.facing > 0 ? 0 : Math.PI)) this.sounds.swingSfx();
    }
    const hits = this.beasts.hatchetHit(hero);
    for (const hit of hits) {
      if (hit.killed) {
        this.repelled += 1;
        this.score += hit.beast.kind === BEAST_WOLF ? TUNE.score.wolf : TUNE.score.boar;
        const meat = hit.beast.kind === BEAST_WOLF ? TUNE.wolf.meat : TUNE.boar.meat;
        hero.stash('meat', meat);
        this.addFloater(hit.beast.x, hit.beast.y - 70, `+${meat} Haunch`, '#e8a33d');
        this.sounds.hitSfx();
      } else {
        this.sounds.hitSfx();
      }
    }

    // Craft keys 1-4.
    for (const key of this.keys.takeCraft()) {
      const recipe = RECIPE_KEYS[key - 1];
      if (!recipe) continue;
      const result = this.builder.build(hero, recipe);
      if (result && typeof result === 'object' && result.built) {
        if (result.built !== 'torch') {
          this.built += 1;
          this.score += TUNE.score.build;
        }
        this.sounds.craft();
      } else if (typeof result === 'string') {
        this.sounds.hurtSfx();
      }
    }

    // Warmth, hunger, beasts, structures.
    const warm = this.builder.fireWithin(hero.x, TUNE.fire.warmRadius) !== null;
    if (hero.metabolise(dt, warm)) {
      this.finish(false, 'Hunger took Ash in the dark.');
      return;
    }
    if (hero.dead) {
      this.finish(false, 'A gloomwolf dragged Ash into the dark.');
      return;
    }
    this.beasts.advance(dt, hero, this.builder.camp, night);
    this.builder.advance(dt);

    // Floaters rise and fade; the banner counts down.
    for (const f of this.floaters) {
      f.y -= 26 * dt;
      f.life -= dt * 0.9;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }
  }

  handleActions() {
    const actions = this.keys.takeActions();
    if (actions & ACT_CONFIRM) {
      if (this.screen === SCREEN.title || this.screen === SCREEN.over || this.screen === SCREEN.won) {
        this.sounds.ensure();
        this.begin();
        return;
      }
      if (this.screen === SCREEN.paused) {
        this.screen = SCREEN.play;
        return;
      }
    }
    if (actions & ACT_PAUSE) {
      if (this.screen === SCREEN.play) this.screen = SCREEN.paused;
      else if (this.screen === SCREEN.paused) this.screen = SCREEN.play;
    }
    if (actions & ACT_MUTE) {
      this.sounds.setMuted(!this.sounds.muted);
    }
    // A swing tap is banked here and spent by the next fixed step.
    if ((actions & ACT_SWING) && this.screen === SCREEN.play) {
      this.pendingSwing = true;
    }
    if (actions & ACT_PANEL && this.screen === SCREEN.play) {
      this.builder.panelOpen = !this.builder.panelOpen;
    }
    if (actions & ACT_SLEEP && this.screen === SCREEN.play) {
      const note = this.builder.sleep(this.hero, this.vale);
      if (note) {
        this.builder.note = note;
        this.builder.noteLeft = 2.4;
        if (note.startsWith('You slept')) {
          // The next fixed step sees the dawn and counts the night (and the
          // win, on night 5); this only announces it.
          this.showBanner(`DAY ${this.vale.day} — YOU SLEPT THROUGH`, 'Dawn breaks over the vale.', 3);
        }
      }
    }
    // Eating keys are read straight from the key set so a held key feeds once per tap.
    if (this.screen === SCREEN.play) {
      if (this.keys.down.has('KeyQ')) {
        const note = this.hero.eat(EAT_BERRY, this.dice);
        if (note) {
          this.keys.down.delete('KeyQ');
          this.builder.note = note;
          this.builder.noteLeft = 1.8;
          this.sounds.eatSfx();
        }
      }
      if (this.keys.down.has('KeyF')) {
        const note = this.hero.eat(EAT_CAP, this.dice);
        if (note) {
          this.keys.down.delete('KeyF');
          this.builder.note = note;
          this.builder.noteLeft = 1.8;
          this.sounds.eatSfx();
        }
      }
      if (this.keys.down.has('KeyR')) {
        const note = this.hero.eat(EAT_MEAT, this.dice);
        if (note) {
          this.keys.down.delete('KeyR');
          this.builder.note = note;
          this.builder.noteLeft = 1.8;
          this.sounds.eatSfx();
        }
      }
    }
  }

  run() {
    let accumulator = 0;
    let last = performance.now();
    const frame = (now) => {
      requestAnimationFrame(frame);
      accumulator += Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      this.handleActions();
      if (this.screen === SCREEN.play && !this.frozen) {
        while (accumulator >= TUNE.step && this.screen === SCREEN.play) {
          this.tick(TUNE.step);
          accumulator -= TUNE.step;
        }
      } else {
        accumulator = 0;
        if (this.screen === SCREEN.title) {
          // The title screen lives: the valley breathes behind the panel.
          this.time += 1 / 60;
          this.vale.advance(1 / 60);
        }
      }
      this.painter.paint(this.screen, this, this.best);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.screen === SCREEN.play) this.screen = SCREEN.paused;
    });
    this.canvas.addEventListener('mousedown', () => {
      if (this.screen === SCREEN.title || this.screen === SCREEN.over || this.screen === SCREEN.won) {
        this.sounds.ensure();
        this.begin();
      }
    });
    try {
      this.best = Number.parseInt(window.localStorage.getItem(TUNE.bestKey) ?? '0', 10) || 0;
    } catch {
      this.best = 0;
    }
    requestAnimationFrame(frame);
  }
}

const canvas = document.getElementById('game');
const game = new EmberfallGame(canvas);

if (shot) {
  // Staged screenshot: paint twice, then signal readiness.
  let painted = 0;
  const paint = () => {
    game.painter.paint(game.screen, game, game.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  game.run();
}
