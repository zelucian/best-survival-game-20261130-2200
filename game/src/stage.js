// Emberfall — deterministic staged states for screenshots.
// One job: pose the game for each screenshot from a fixed seed, then freeze
// it so the frame is exactly reproducible. Each shot is a real state of the
// game's own rules: the same valley, the same pack, the same beasts a
// player could reach — posed, never drawn by hand.

import { SCREEN, TUNE } from './tuning.js';

function poseHero(game, x, opts) {
  const hero = game.hero;
  hero.x = x;
  hero.y = game.vale.groundAt(x);
  hero.facing = opts.facing || 1;
  hero.health = opts.health ?? 100;
  hero.hunger = opts.hunger ?? 100;
  hero.pack = opts.pack || { wood: 0, stone: 0, berry: 0, cap: 0, meat: 0 };
  hero.torch = !!opts.torch;
  hero.stepPhase = opts.stepPhase || 0;
  hero.swingLeft = opts.swing ? 0.2 : 0;
  hero.swingAngle = 0;
  hero.channelNode = null;
  hero.channelLeft = 0;
}

function raiseCamp(game, cx) {
  const vale = game.vale;
  game.builder.camp = [
    { kind: 'fire', x: cx - 120, y: vale.groundAt(cx - 120), lit: true, fuel: 0.8, flicker: 1.2 },
    { kind: 'wall', x: cx + 190, y: vale.groundAt(cx + 190), hp: 30, broken: false },
    { kind: 'lean', x: cx - 300, y: vale.groundAt(cx - 300) },
  ];
}

function poseWolf(game, x, opts) {
  const wolf = game.beasts.spawnWolf(x, !!(opts && opts.starving));
  wolf.runPhase = (opts && opts.phase) || 0;
  wolf.state = (opts && opts.state) || 'hunt';
  return wolf;
}

function poseBoar(game, x, opts) {
  const boar = game.beasts.spawnBoar(x);
  boar.runPhase = (opts && opts.phase) || 0;
  boar.state = (opts && opts.state) || 'graze';
  return boar;
}

function setClock(game, day, frac) {
  game.vale.time = (day - 1) * TUNE.daySeconds + frac * TUNE.daySeconds;
  game.vale.day = day;
}

export function stageScene(game, name) {
  const vale = game.vale;
  game.frozen = true;
  game.beasts.reset();
  game.builder.reset();
  game.floaters = [];
  game.banner = null;
  game.score = 0;
  game.nightsSurvived = 0;
  game.gathered = 0;
  game.built = 0;
  game.repelled = 0;

  if (name === 'day') {
    // The cover: mid-morning of day 2, camp built, pack full, a wolf
    // stalking at the treeline and a boar grazing — everything in one frame.
    game.screen = SCREEN.play;
    setClock(game, 2, 0.28);
    vale.weather = 'clear';
    const cx = 1600;
    poseHero(game, cx, {
      facing: 1, health: 88, hunger: 72, stepPhase: 2.1, swing: true,
      pack: { wood: 8, stone: 5, berry: 4, cap: 2, meat: 1 },
    });
    raiseCamp(game, cx);
    poseWolf(game, cx + 430, { phase: 1.4 });
    poseBoar(game, cx - 430, { phase: 0.8 });
    game.score = 342;
    game.nightsSurvived = 1;
    game.gathered = 21;
    game.built = 3;
    game.repelled = 2;
    // Pose Ash mid-chop so the channelling ring shows on the cover.
    const chopPine = game.vale.nodes.find((n) => n.kind === 'pine' && !n.taken && Math.abs(n.x - cx) < 120);
    if (chopPine) {
      game.hero.channelNode = chopPine;
      game.hero.channelLeft = 0.45;
    }
    game.floaters = [{ x: cx + 60, y: vale.groundAt(cx) - 120, text: '+1 Wood', color: '#ffd23d', life: 1 }];
    return;
  }

  if (name === 'night') {
    // Night 3: torch lit, three gloomwolves closing in on the campfire's
    // edge, fireflies out, health and hunger both pressing.
    game.screen = SCREEN.play;
    setClock(game, 3, 0.78);
    vale.weather = 'clear';
    const cx = 1500;
    poseHero(game, cx, {
      facing: -1, health: 62, hunger: 44, torch: true, stepPhase: 0.6,
      pack: { wood: 3, stone: 2, berry: 1, cap: 1, meat: 2 },
    });
    raiseCamp(game, cx);
    poseWolf(game, cx - 330, { phase: 2.2, starving: true });
    poseWolf(game, cx + 300, { phase: 0.9, starving: true });
    poseWolf(game, cx + 470, { phase: 3.1, starving: true });
    game.score = 718;
    game.nightsSurvived = 2;
    game.gathered = 48;
    game.built = 5;
    game.repelled = 6;
    game.banner = { text: 'NIGHT 3 — THEY ARE HUNGRY', sub: 'Stay in the firelight', life: 1 };
    return;
  }

  if (name === 'craft') {
    // Afternoon of day 2: the crafting panel open over a built camp,
    // a wolf circling the firelight at a safe distance.
    game.screen = SCREEN.play;
    setClock(game, 2, 0.45);
    vale.weather = 'clear';
    const cx = 1400;
    poseHero(game, cx, {
      facing: 1, health: 94, hunger: 81, stepPhase: 4.4,
      pack: { wood: 11, stone: 7, berry: 5, cap: 3, meat: 0 },
    });
    raiseCamp(game, cx);
    poseWolf(game, cx + 380, { phase: 1.1, state: 'circle' });
    poseBoar(game, cx - 520, { phase: 2.6 });
    game.builder.panelOpen = true;
    game.score = 486;
    game.nightsSurvived = 1;
    game.gathered = 33;
    game.built = 3;
    game.repelled = 3;
    return;
  }

  if (name === 'dawn') {
    // The win: dawn of day 6, the camp that carried Ash through five
    // nights standing behind the end panel.
    game.screen = SCREEN.won;
    setClock(game, 6, 0.02);
    vale.weather = 'clear';
    const cx = 1600;
    poseHero(game, cx, {
      facing: 1, health: 71, hunger: 58, stepPhase: 1.2,
      pack: { wood: 4, stone: 3, berry: 2, cap: 1, meat: 1 },
    });
    raiseCamp(game, cx);
    game.score = 1240;
    game.best = game.score;
    game.nightsSurvived = 5;
    game.gathered = 86;
    game.built = 9;
    game.repelled = 14;
    return;
  }

  // Unknown shot name: fall back to the day cover.
  stageScene(game, 'day');
}
