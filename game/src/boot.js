// Emberfall — Survive the Ashen Vale. Boot and the one loop.
// One purpose: own the state machine (title / play / paused / over / won) and
// wire the valley, the hero, the beasts and the maker together.
// Fixed 1/60 s steps; the renderer draws what is there.
//
// ?seed=N fixes the valley. ?shot=day|night|craft|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { SCREEN, TUNE } from './tuning.js';
import { SeededDice } from './dice.js';
import { Vale } from './vale.js';
import { Hero, FOOD_BERRY, FOOD_CAP, FOOD_MEAT } from './hero.js';
import { BeastPack, KIND_BOAR, KIND_WOLF } from './beasts.js';
import { Builder, RECIPE_ORDER } from './build.js';
import { AudioBank } from './sounds.js';
import { KEY_CONFIRM, KEY_JOURNAL, KEY_MUTE, KEY_PANEL, KEY_PAUSE, KEY_SLEEP, KEY_SWING, Input } from './keys.js';
import { FieldJournal } from './quests.js';
import { makePainter } from './painter.js';
import { stageScene } from './stage.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME_SECONDS = 0.25;

const query = new URLSearchParams(window.location.search);
const stagedShot = query.get('shot');
const seedText = Number.parseInt(query.get('seed') ?? '', 10);
const seedValue = Number.isInteger(seedText) ? seedText : 7;

export class Emberfall {
  constructor(canvas) {
    this.canvas = canvas;
    this.rng = new SeededDice(seedValue);
    this.valley = new Vale(this.rng, seedValue);
    this.ash = new Hero(this.valley);
    this.beastPack = new BeastPack(this.valley, this.rng);
    this.maker = new Builder(this.valley);
    this.journal = new FieldJournal();
    this.audio = new AudioBank();
    this.renderer = makePainter(canvas);
    this.input = new Input(canvas);
    this.mode = SCREEN.title;
    this.points = 0;
    this.bestScore = 0;
    this.driftText = [];
    this.announcement = null;
    this.elapsed = 0;
    this.posed = false;
    this.camX = 0;
    this.nearNode = null;
    this.nightsLived = 0;
    this.harvested = 0;
    this.raised = 0;
    this.drivenOff = 0;
    this.deathNote = '';
    this.wasNightBefore = false;
    this.swingQueued = false;
    window.__game = this;
    if (stagedShot) stageScene(this, stagedShot);
  }

  start() {
    this.rng = new SeededDice((Date.now() % 100000) || 7);
    this.valley = new Vale(this.rng, (Date.now() % 100000) || 7);
    this.ash = new Hero(this.valley);
    this.beastPack = new BeastPack(this.valley, this.rng);
    this.maker = new Builder(this.valley);
    this.journal = new FieldJournal();
    this.points = 0;
    this.driftText = [];
    this.announcement = null;
    this.elapsed = 0;
    this.nightsLived = 0;
    this.harvested = 0;
    this.raised = 0;
    this.drivenOff = 0;
    this.deathNote = '';
    this.wasNightBefore = false;
    this.mode = SCREEN.play;
    this.posed = false;
    this.announce('DAY 1 — GATHER BEFORE DUSK', 'Wood, stone, berries. Build a fire before night.', 3.2);
    if (this.audio.unlock()) this.audio.dawnChime();
  }

  announce(text, sub, life) {
    this.announcement = { text, sub: sub || '', life: life || 2.4 };
  }

  addDrift(x, y, text, color) {
    this.driftText.push({ x, y, text, color, life: 1.1 });
  }

  /** Bank quest rewards and float the news above Ash. Called after
   *  every journal event; a no-op when nothing closed. */
  bankQuest() {
    for (const closed of this.journal.takeClosed()) {
      this.addDrift(this.ash.x, this.ash.y - 140, `Quest done: ${closed.title} +${closed.reward}`, '#ffd23d');
    }
  }

  end(won, cause) {
    this.mode = won ? SCREEN.won : SCREEN.over;
    this.deathNote = cause || '';
    this.bestScore = Math.max(this.bestScore, this.points);
    try {
      window.localStorage.setItem(TUNE.bestKey, String(this.bestScore));
    } catch {
      // Storage can be off: the best score then lasts this visit only.
    }
    if (won) this.audio.winFanfare();
    else this.audio.loseDirge();
  }

  /** One fixed step of the live game. */
  step(dt) {
    const valley = this.valley;
    const ash = this.ash;
    this.elapsed += dt;

    const daybreak = valley.tickClock(dt);
    const isNight = valley.nightNow();
    if (daybreak) {
      this.nightsLived += 1;
      this.points += TUNE.score.dawn + TUNE.score.nightSurvived;
      this.points += this.journal.noteNightSurvived(this.nightsLived);
      this.bankQuest();
      if (this.nightsLived >= TUNE.nightsToWin) {
        // Surviving the fifth night is the win: a rescue bonus on top.
        this.points += TUNE.score.rescue;
        this.points += this.journal.noteWon();
        this.bankQuest();
        this.end(true);
        return;
      }
      this.announce(`DAY ${valley.day} — YOU SURVIVED THE NIGHT`, 'Gather, repair, eat. The next night is hungrier.', 3.2);
      this.audio.dawnChime();
    }
    if (isNight && !this.wasNightBefore) {
      this.announce(`NIGHT ${valley.day} — THE GLOOMWOLVES WAKE`, 'Stay in the firelight. Your torch keeps them back.', 3);
      this.audio.howlCry();
    }
    this.wasNightBefore = isNight;
    if (valley.weather === 'rain' && this.rng.chance(0.001)) this.audio.thunderRoll();

    // Movement, harvesting and feeding the fire. Standing right at a lit
    // campfire, the same held key feeds it a log instead of harvesting —
    // otherwise a node beside the fire would make feeding unreachable.
    const move = this.input.moveDirection();
    const isSprinting = this.input.isSprinting();
    ash.walk(move, isSprinting, dt);
    this.nearNode = valley.nearestNode(ash.x, 70);
    const nearFire = this.maker.fireNear(ash.x, 60);
    if (nearFire && nearFire.isLit) {
      const wasFed = this.maker.feed(ash, this.input.isGatherHeld(), dt);
      if (wasFed) {
        this.audio.craftChime();
        this.points += this.journal.noteFedFire();
        this.bankQuest();
      }
      ash.harvest(null, false, dt);
    } else {
      const gain = ash.harvest(this.nearNode, this.input.isGatherHeld(), dt);
      if (gain) {
        ash.store(gain.kind, gain.amount);
        this.harvested += gain.amount;
        this.points += TUNE.score.gather;
        this.points += this.journal.noteGather(gain.kind, gain.amount);
        this.bankQuest();
        const floaterText = gain.kind === 'pine' ? '+1 Wood' : gain.kind === 'stone' ? '+1 Stone' : gain.kind === 'berry' ? '+1 Sunberry' : '+1 Pale cap';
        this.addDrift(ash.x, ash.y - 110, floaterText, '#ffd23d');
        this.audio.chopSound();
      }
    }

    // Hatchet swing. readInput() banks the tap (it consumes the queue
    // once a frame); the step spends it, so a swing is never lost between
    // the two, however many fixed steps a frame runs.
    if (this.swingQueued) {
      this.swingQueued = false;
      if (ash.swing(ash.heading > 0 ? 0 : Math.PI)) this.audio.swingSound();
    }
    const strikes = this.beastPack.hatchetHits(ash);
    for (const strike of strikes) {
      if (strike.killed) {
        this.drivenOff += 1;
        this.points += strike.beast.kind === KIND_WOLF ? TUNE.score.wolf : TUNE.score.boar;
        this.points += this.journal.noteDrivenOff(strike.beast.kind);
        this.bankQuest();
        const haunches = strike.beast.kind === KIND_WOLF ? TUNE.wolf.meat : TUNE.boar.meat;
        ash.store('meat', haunches);
        this.addDrift(strike.beast.x, strike.beast.y - 70, `+${haunches} Haunch`, '#e8a33d');
        this.audio.hitSound();
      } else {
        this.audio.hitSound();
      }
    }

    // Craft keys 1-4.
    for (const craftKey of this.input.readCraft()) {
      const craftRecipe = RECIPE_ORDER[craftKey - 1];
      if (!craftRecipe) continue;
      const craftResult = this.maker.raise(ash, craftRecipe);
      if (craftResult && typeof craftResult === 'object' && craftResult.built) {
        if (craftResult.built !== 'torch') {
          this.raised += 1;
          this.points += TUNE.score.build;
        }
        this.points += this.journal.noteBuilt(craftResult.built);
        this.bankQuest();
        this.audio.craftChime();
      } else if (typeof craftResult === 'string') {
        this.audio.hurtSound();
      }
    }

    // Warmth, hunger, beasts, structures.
    const isWarm = this.maker.fireNear(ash.x, TUNE.fire.warmRadius) !== null;
    if (ash.burnEnergy(dt, isWarm)) {
      this.end(false, 'Hunger took Ash in the dark.');
      return;
    }
    if (ash.isDead) {
      this.end(false, 'A gloomwolf dragged Ash into the dark.');
      return;
    }
    this.beastPack.advance(dt, ash, this.maker.structures, isNight);
    this.maker.age(dt);

    // Floaters rise and fade; the banner counts down.
    for (const floater of this.driftText) {
      floater.y -= 26 * dt;
      floater.life -= dt * 0.9;
    }
    this.driftText = this.driftText.filter((floater) => floater.life > 0);
    if (this.announcement) {
      this.announcement.life -= dt;
      if (this.announcement.life <= 0) this.announcement = null;
    }
  }

  readInput() {
    const pressed = this.input.readActions();
    if (pressed & KEY_CONFIRM) {
      if (this.mode === SCREEN.title || this.mode === SCREEN.over || this.mode === SCREEN.won) {
        this.audio.unlock();
        this.start();
        return;
      }
      if (this.mode === SCREEN.paused) {
        this.mode = SCREEN.play;
        return;
      }
    }
    if (pressed & KEY_PAUSE) {
      if (this.mode === SCREEN.play) this.mode = SCREEN.paused;
      else if (this.mode === SCREEN.paused) this.mode = SCREEN.play;
    }
    if (pressed & KEY_MUTE) {
      this.audio.setMute(!this.audio.isMuted);
    }
    // A swing tap is banked here and spent by the next fixed step.
    if ((pressed & KEY_SWING) && this.mode === SCREEN.play) {
      this.swingQueued = true;
    }
    if (pressed & KEY_PANEL && this.mode === SCREEN.play) {
      this.maker.isPanelOpen = !this.maker.isPanelOpen;
    }
    if (pressed & KEY_JOURNAL && this.mode === SCREEN.play) {
      this.journal.isOpen = !this.journal.isOpen;
    }
    if (pressed & KEY_SLEEP && this.mode === SCREEN.play) {
      const message = this.maker.rest(this.ash, this.valley);
      if (message) {
        this.maker.notice = message;
        this.maker.noticeLeft = 2.4;
        if (message.startsWith('You slept')) {
          // The next fixed step sees the dawn and counts the night (and the
          // win, on night 5); this only announces it.
          this.announce(`DAY ${this.valley.day} — YOU SLEPT THROUGH`, 'Dawn breaks over the vale.', 3);
        }
      }
    }
    // Eating keys are read straight from the key set so a held key feeds once per tap.
    if (this.mode === SCREEN.play) {
      if (this.input.pressed.has('KeyQ')) {
        const message = this.ash.consume(FOOD_BERRY, this.rng);
        if (message) {
          this.input.pressed.delete('KeyQ');
          this.maker.notice = message;
          this.maker.noticeLeft = 1.8;
          this.audio.eatSound();
          this.points += this.journal.noteAte();
          this.bankQuest();
        }
      }
      if (this.input.pressed.has('KeyF')) {
        const message = this.ash.consume(FOOD_CAP, this.rng);
        if (message) {
          this.input.pressed.delete('KeyF');
          this.maker.notice = message;
          this.maker.noticeLeft = 1.8;
          this.audio.eatSound();
          this.points += this.journal.noteAte();
          this.bankQuest();
        }
      }
      if (this.input.pressed.has('KeyR')) {
        const message = this.ash.consume(FOOD_MEAT, this.rng);
        if (message) {
          this.input.pressed.delete('KeyR');
          this.maker.notice = message;
          this.maker.noticeLeft = 1.8;
          this.audio.eatSound();
          this.points += this.journal.noteAte();
          this.bankQuest();
        }
      }
    }
  }

  startLoop() {
    let lag = 0;
    let prevNow = performance.now();
    const loop = (stamp) => {
      requestAnimationFrame(loop);
      lag += Math.min((stamp - prevNow) / 1000, MAX_FRAME_SECONDS);
      prevNow = stamp;
      this.readInput();
      if (this.mode === SCREEN.play && !this.posed) {
        while (lag >= TUNE.step && this.mode === SCREEN.play) {
          this.step(TUNE.step);
          lag -= TUNE.step;
        }
      } else {
        lag = 0;
        if (this.mode === SCREEN.title) {
          // The title screen lives: the valley breathes behind the panel.
          this.elapsed += 1 / 60;
          this.valley.tickClock(1 / 60);
        }
      }
      this.renderer.render(this.mode, this, this.bestScore);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === SCREEN.play) this.mode = SCREEN.paused;
    });
    this.canvas.addEventListener('mousedown', () => {
      if (this.mode === SCREEN.title || this.mode === SCREEN.over || this.mode === SCREEN.won) {
        this.audio.unlock();
        this.start();
      }
    });
    try {
      this.bestScore = Number.parseInt(window.localStorage.getItem(TUNE.bestKey) ?? '0', 10) || 0;
    } catch {
      this.bestScore = 0;
    }
    requestAnimationFrame(loop);
  }
}

const board = document.getElementById('game');
const emberfall = new Emberfall(board);

if (stagedShot) {
  // Staged screenshot: paint twice, then signal readiness.
  let paintedFrames = 0;
  const drawFrame = () => {
    emberfall.renderer.render(emberfall.mode, emberfall, emberfall.bestScore);
    paintedFrames += 1;
    if (paintedFrames < 2) requestAnimationFrame(drawFrame);
    else window.__shotReady = true;
  };
  requestAnimationFrame(drawFrame);
} else {
  emberfall.startLoop();
}
