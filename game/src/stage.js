// Emberfall — deterministic staged states for screenshots.
// One purpose: pose the game for each screenshot from a fixed seed, then freeze
// it so the frame is exactly reproducible. Each shot is a real state of the
// game's own rules: the same valley, the same satchel, the same beasts a
// player could reach — posed, never drawn by hand.

import { SCREEN, TUNE } from './tuning.js';

function placeHero(game, x, pose) {
  const ash = game.ash;
  ash.x = x;
  ash.y = game.valley.groundHeight(x);
  ash.heading = pose.facing || 1;
  ash.hp = pose.health ?? 100;
  ash.appetite = pose.hunger ?? 100;
  ash.satchel = pose.satchel || { wood: 0, stone: 0, berry: 0, cap: 0, meat: 0 };
  ash.hasTorch = !!pose.hasTorch;
  ash.stepCycle = pose.stepCycle || 0;
  ash.swingTime = pose.swing ? 0.2 : 0;
  ash.swingArc = 0;
  ash.focusNode = null;
  ash.focusTime = 0;
}

function buildCamp(game, centerX) {
  const valley = game.valley;
  game.maker.structures = [
    { kind: 'fire', x: centerX - 120, y: valley.groundHeight(centerX - 120), isLit: true, fuelLeft: 0.8, flickerPhase: 1.2 },
    { kind: 'wall', x: centerX + 190, y: valley.groundHeight(centerX + 190), durability: 30, isBroken: false },
    { kind: 'lean', x: centerX - 300, y: valley.groundHeight(centerX - 300) },
  ];
}

function placeWolf(game, x, pose) {
  const wolf = game.beastPack.releaseWolf(x, !!(pose && pose.famished));
  wolf.gaitPhase = (pose && pose.gaitPhase) || 0;
  wolf.mood = (pose && pose.mood) || 'hunt';
  return wolf;
}

function placeBoar(game, x, pose) {
  const boar = game.beastPack.releaseBoar(x);
  boar.gaitPhase = (pose && pose.gaitPhase) || 0;
  boar.mood = (pose && pose.mood) || 'graze';
  return boar;
}

function setTime(game, day, frac) {
  game.valley.time = (day - 1) * TUNE.daySeconds + frac * TUNE.daySeconds;
  game.valley.day = day;
}

export function stageScene(game, shotName) {
  const valley = game.valley;
  game.posed = true;
  game.beastPack.restart();
  game.maker.restart();
  game.driftText = [];
  game.announcement = null;
  game.points = 0;
  game.nightsLived = 0;
  game.harvested = 0;
  game.raised = 0;
  game.drivenOff = 0;

  if (shotName === 'day') {
    // The cover: mid-morning of day 2, camp built, satchel full, a wolf
    // stalking at the treeline and a boar grazing — everything in one frame.
    game.mode = SCREEN.play;
    setTime(game, 2, 0.28);
    valley.weather = 'clear';
    const centerX = 1600;
    placeHero(game, centerX, {
      facing: 1, health: 88, hunger: 72, stepCycle: 2.1, swing: true,
      satchel: { wood: 8, stone: 5, berry: 4, cap: 2, meat: 1 },
    });
    buildCamp(game, centerX);
    placeWolf(game, centerX + 430, { gaitPhase: 1.4 });
    placeBoar(game, centerX - 430, { gaitPhase: 0.8 });
    game.points = 342;
    game.nightsLived = 1;
    game.harvested = 21;
    game.raised = 3;
    game.drivenOff = 2;
    // Pose Ash mid-chop so the channelling ring shows on the cover.
    const chopTarget = game.valley.nodes.find((n) => n.kind === 'pine' && !n.stripped && Math.abs(n.x - centerX) < 120);
    if (chopTarget) {
      game.ash.focusNode = chopTarget;
      game.ash.focusTime = 0.45;
    }
    game.driftText = [{ x: centerX + 60, y: valley.groundHeight(centerX) - 120, text: '+1 Wood', color: '#ffd23d', life: 1 }];
    return;
  }

  if (shotName === 'night') {
    // Night 3: torch lit, three gloomwolves closing in on the campfire's
    // edge, fireflies out, health and hunger both pressing.
    game.mode = SCREEN.play;
    setTime(game, 3, 0.78);
    valley.weather = 'clear';
    const centerX = 1500;
    placeHero(game, centerX, {
      facing: -1, health: 62, hunger: 44, hasTorch: true, stepCycle: 0.6,
      satchel: { wood: 3, stone: 2, berry: 1, cap: 1, meat: 2 },
    });
    buildCamp(game, centerX);
    placeWolf(game, centerX - 330, { gaitPhase: 2.2, famished: true });
    placeWolf(game, centerX + 300, { gaitPhase: 0.9, famished: true });
    placeWolf(game, centerX + 470, { gaitPhase: 3.1, famished: true });
    game.points = 718;
    game.nightsLived = 2;
    game.harvested = 48;
    game.raised = 5;
    game.drivenOff = 6;
    game.announcement = { text: 'NIGHT 3 — THEY ARE HUNGRY', sub: 'Stay in the firelight', life: 1 };
    return;
  }

  if (shotName === 'craft') {
    // Afternoon of day 2: the crafting panel open over a built camp,
    // a wolf circling the firelight at a safe distance.
    game.mode = SCREEN.play;
    setTime(game, 2, 0.45);
    valley.weather = 'clear';
    const centerX = 1400;
    placeHero(game, centerX, {
      facing: 1, health: 94, hunger: 81, stepCycle: 4.4,
      satchel: { wood: 11, stone: 7, berry: 5, cap: 3, meat: 0 },
    });
    buildCamp(game, centerX);
    placeWolf(game, centerX + 380, { gaitPhase: 1.1, mood: 'circle' });
    placeBoar(game, centerX - 520, { gaitPhase: 2.6 });
    game.maker.isPanelOpen = true;
    game.points = 486;
    game.nightsLived = 1;
    game.harvested = 33;
    game.raised = 3;
    game.drivenOff = 3;
    return;
  }

  if (shotName === 'dawn') {
    // The win: dawn of day 6, the camp that carried Ash through five
    // nights standing behind the end panel.
    game.mode = SCREEN.won;
    setTime(game, 6, 0.02);
    valley.weather = 'clear';
    const centerX = 1600;
    placeHero(game, centerX, {
      facing: 1, health: 71, hunger: 58, stepCycle: 1.2,
      satchel: { wood: 4, stone: 3, berry: 2, cap: 1, meat: 1 },
    });
    buildCamp(game, centerX);
    game.points = 1240;
    game.bestScore = game.points;
    game.nightsLived = 5;
    game.harvested = 86;
    game.raised = 9;
    game.drivenOff = 14;
    return;
  }

  // Unknown shot name: fall back to the day cover.
  stageScene(game, 'day');
}
