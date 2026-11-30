// Emberfall — the HUD and the screens, drawn in the same hand as the
// world: parchment panels, wood edges, ink text. One job: everything the
// hero reads — health, hunger, the clock, the pack, the crafting panel
// and the title / pause / end screens.

import { COLORS, RECIPES, SCREEN, TUNE } from './tuning.js';

const INK = COLORS.ink;
const PARCHMENT = COLORS.parchment;
const PANEL = COLORS.panel;
const EDGE = COLORS.panelEdge;
const DIM = COLORS.parchmentDim;
const VIEW_W = TUNE.view.width;
const VIEW_H = TUNE.view.height;

function drawBar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.fillStyle = filled ? COLORS.health : '#4a2a24';
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.32);
  ctx.bezierCurveTo(x - size * 0.55, y - size * 0.28, x - size * 0.1, y - size * 0.7, x, y - size * 0.18);
  ctx.bezierCurveTo(x + size * 0.1, y - size * 0.7, x + size * 0.55, y - size * 0.28, x, y + size * 0.32);
  ctx.closePath();
  ctx.fill();
}

function drawPackIcon(ctx, kind, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.62, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, 0, size * 0.2, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a8814f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, 0, size * 0.1, size * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9a9da0';
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, size * 0.3);
    ctx.lineTo(-size * 0.3, -size * 0.35);
    ctx.lineTo(size * 0.25, -size * 0.4);
    ctx.lineTo(size * 0.5, size * 0.1);
    ctx.lineTo(size * 0.3, size * 0.35);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = '#d84a5a';
    ctx.beginPath();
    ctx.arc(-size * 0.22, size * 0.1, size * 0.26, 0, Math.PI * 2);
    ctx.arc(size * 0.22, size * 0.1, size * 0.26, 0, Math.PI * 2);
    ctx.arc(0, -size * 0.18, size * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f5a34';
    ctx.fillRect(-1, -size * 0.55, 2, size * 0.3);
  } else if (kind === 'cap') {
    ctx.fillStyle = '#e8ddc4';
    ctx.fillRect(-size * 0.14, 0, size * 0.28, size * 0.4);
    ctx.fillStyle = '#c9b8d8';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.45, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'meat') {
    ctx.fillStyle = '#b85a3a';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.42, size * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8ddc4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(size * 0.3, -size * 0.2);
    ctx.lineTo(size * 0.55, -size * 0.45);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function costLine(recipe) {
  const parts = [`${recipe.cost.wood} wood`];
  if (recipe.cost.stone) parts.push(`${recipe.cost.stone} stone`);
  if (recipe.cost.cap) parts.push('1 pale cap');
  return parts.join(' · ');
}

function drawTopBar(ctx, label, game, best) {
  const hero = game.hero;
  const vale = game.vale;
  drawPanel(ctx, 14, 12, 430, 66);
  drawHeart(ctx, 38, 40, 26, hero.health > 0);
  drawBar(ctx, 56, 24, 180, 16, hero.health / 100, COLORS.health, COLORS.healthBack);
  label(`Health ${Math.ceil(hero.health)}`, 244, 38, 15, PARCHMENT, 'left');
  label('Hunger', 56, 62, 13, DIM, 'left');
  drawBar(ctx, 118, 52, 118, 12, hero.hunger / 100, COLORS.hunger, COLORS.hungerBack);
  label(`${Math.ceil(hero.hunger)}`, 244, 64, 13, PARCHMENT, 'left');

  // The clock: a small dial with the sun or moon on its arc, and the day.
  drawPanel(ctx, 456, 12, 250, 66);
  const f = vale.dayFrac();
  const cx = 486;
  const cy = 62;
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, Math.PI, 0);
  ctx.stroke();
  const ang = Math.PI + f * Math.PI;
  const ox = cx + Math.cos(ang) * 20;
  const oy = cy + Math.sin(ang) * 20;
  ctx.fillStyle = vale.isNight() ? '#e8ecf4' : COLORS.gold;
  ctx.beginPath();
  ctx.arc(ox, oy, 7, 0, Math.PI * 2);
  ctx.fill();
  label(vale.clockLabel(), 516, 40, 17, PARCHMENT, 'left');
  label(vale.isNight() ? 'Night — stay by the fire' : vale.isDusk() ? 'Dusk — night is coming' : 'Daylight — gather', 516, 62, 13, DIM, 'left');

  // Score, top right.
  drawPanel(ctx, VIEW_W - 234, 12, 220, 66);
  label(`Score ${game.score}`, VIEW_W - 220, 40, 18, PARCHMENT, 'left');
  label(`Best ${best}   ·   ${game.nightsSurvived} night${game.nightsSurvived === 1 ? '' : 's'} survived`, VIEW_W - 220, 62, 13, DIM, 'left');
}

function drawPack(ctx, label, game) {
  const hero = game.hero;
  const items = [
    ['wood', hero.pack.wood],
    ['stone', hero.pack.stone],
    ['berry', hero.pack.berry],
    ['cap', hero.pack.cap],
    ['meat', hero.pack.meat],
  ];
  const w = 344;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 58;
  drawPanel(ctx, x, y, w, 46);
  let px = x + 22;
  for (const [kind, count] of items) {
    drawPackIcon(ctx, kind, px, y + 23, 24);
    label(String(count), px + 15, y + 30, 16, PARCHMENT, 'left');
    px += 64;
  }
}

function drawCraftPanel(ctx, label, game) {
  const hero = game.hero;
  const panelW = 460;
  const panelH = 236;
  const x = VIEW_W - panelW - 16;
  const y = 92;
  drawPanel(ctx, x, y, panelW, panelH);
  label('CRAFTING — press 1-4', x + 20, y + 30, 17, PARCHMENT, 'left', true);
  label('C to close', x + panelW - 20, y + 30, 13, DIM, 'right');
  let rowY = y + 58;
  RECIPES.forEach((recipe, index) => {
    const afford = game.builder.affordable(hero, recipe.key);
    ctx.fillStyle = afford ? PARCHMENT : '#8b7a5e';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${index + 1}  ${recipe.name}`, x + 20, rowY);
    ctx.fillStyle = DIM;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(costLine(recipe), x + 150, rowY);
    ctx.fillStyle = DIM;
    ctx.fillText(recipe.blurb, x + 20, rowY + 18);
    rowY += 42;
  });
}

function drawPrompt(ctx, label, game) {
  const builder = game.builder;
  if (builder.noteLeft > 0 && builder.note) {
    label(builder.note, VIEW_W / 2, VIEW_H - 88, 16, COLORS.gold, 'center');
    return;
  }
  if (game.screen !== SCREEN.play) return;
  // Right beside a lit fire, feeding it wins over harvesting a node.
  const fire = builder.fireWithin(game.hero.x, 60);
  if (fire && fire.lit) {
    label('Campfire — hold E to feed it a log', VIEW_W / 2, VIEW_H - 88, 16, PARCHMENT, 'center');
    return;
  }
  const node = game.nearestNode;
  if (node) {
    label(game.vale.harvestLabel(node), VIEW_W / 2, VIEW_H - 88, 16, PARCHMENT, 'center');
  }
}

function drawBanner(ctx, label, game) {
  if (!game.banner || game.banner.life <= 0) return;
  ctx.globalAlpha = Math.min(1, game.banner.life);
  label(game.banner.text, VIEW_W / 2, 150, 44, PARCHMENT, 'center', true);
  if (game.banner.sub) label(game.banner.sub, VIEW_W / 2, 184, 18, DIM, 'center');
  ctx.globalAlpha = 1;
}

function drawHint(ctx, label) {
  // Above the pack strip, never under it: the strip tops at 662.
  label('A/D move · Shift sprint · E gather / feed fire · Click / J swing hatchet · 1-4 craft · C crafting · Z sleep · P pause · M mute', VIEW_W / 2, VIEW_H - 66, 13, 'rgba(243, 230, 200, 0.75)', 'center');
}

function drawTitle(ctx, label, game, best) {
  ctx.fillStyle = 'rgba(10, 8, 6, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  label('EMBERFALL', VIEW_W / 2, 210, 84, PARCHMENT, 'center', true);
  label('— Survive the Ashen Vale —', VIEW_W / 2, 252, 24, COLORS.hunger, 'center', true);
  label('Stranded in a valley that burns at dusk. Gather by day, build by dusk,', VIEW_W / 2, 310, 18, PARCHMENT, 'center');
  label('and keep the fire lit when the gloomwolves come out at night.', VIEW_W / 2, 336, 18, PARCHMENT, 'center');
  label('Survive 5 nights — dawn of day 6 is your rescue.', VIEW_W / 2, 372, 18, DIM, 'center');
  label('Press Enter or click to begin', VIEW_W / 2, 440, 22, COLORS.gold, 'center', true);
  label('A/D move · Shift sprint · E gather · Click swing · 1-4 craft · C panel · Z sleep', VIEW_W / 2, 480, 15, DIM, 'center');
  if (best > 0) label(`Best score ${best}`, VIEW_W / 2, 520, 15, DIM, 'center');
}

function drawEnd(ctx, label, game, best, won) {
  drawPanel(ctx, VIEW_W / 2 - 330, 150, 660, 330);
  if (won) {
    label('DAWN OF DAY 6', VIEW_W / 2, 215, 40, COLORS.gold, 'center', true);
    label('You survived the Ashen Vale.', VIEW_W / 2, 258, 22, PARCHMENT, 'center', true);
    label('A rescue lantern rises over the ridge — Ash walks home.', VIEW_W / 2, 290, 16, DIM, 'center');
  } else {
    label('THE VALE KEEPS YOU', VIEW_W / 2, 215, 40, COLORS.health, 'center', true);
    label(game.deathCause || 'Ash fell in the dark.', VIEW_W / 2, 258, 20, PARCHMENT, 'center', true);
    label('The valley forgets quickly. Try again.', VIEW_W / 2, 290, 16, DIM, 'center');
  }
  label(`Score ${game.score}   ·   Best ${Math.max(best, game.score)}`, VIEW_W / 2, 340, 18, PARCHMENT, 'center');
  label(`Days survived ${game.nightsSurvived}   ·   Gathered ${game.gathered}   ·   Built ${game.built}   ·   Beasts driven off ${game.repelled}`, VIEW_W / 2, 372, 15, DIM, 'center');
  label('Press Enter or click to play again', VIEW_W / 2, 430, 18, COLORS.gold, 'center', true);
}

export function drawOverlay(ctx, label, game, screen, best) {
  if (screen === SCREEN.title) {
    drawTitle(ctx, label, game, best);
    return;
  }
  if (screen === SCREEN.over || screen === SCREEN.won) {
    // The dim goes down first so the HUD stays readable above it, then the panel.
    ctx.fillStyle = screen === SCREEN.won ? 'rgba(20, 26, 12, 0.45)' : 'rgba(16, 8, 6, 0.5)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawTopBar(ctx, label, game, best);
    drawPack(ctx, label, game);
    drawEnd(ctx, label, game, best, screen === SCREEN.won);
    return;
  }
  drawTopBar(ctx, label, game, best);
  drawPack(ctx, label, game);
  if (game.builder.panelOpen) drawCraftPanel(ctx, label, game);
  drawPrompt(ctx, label, game);
  drawBanner(ctx, label, game);
  if (screen === SCREEN.play) drawHint(ctx, label);
  if (screen === SCREEN.paused) {
    ctx.fillStyle = 'rgba(10, 8, 6, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    label('PAUSED', VIEW_W / 2, 330, 56, PARCHMENT, 'center', true);
    label('Press P or Enter to carry on', VIEW_W / 2, 380, 18, DIM, 'center');
  }
}
