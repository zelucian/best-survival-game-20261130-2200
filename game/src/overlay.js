// Emberfall — the HUD and the screens, drawn in the same hand as the
// world: parchment panels, wood edges, ink text. One purpose: everything the
// hero reads — health, hunger, the clock, the satchel, the crafting panel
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

function priceLine(recipe) {
  const chunks = [`${recipe.cost.wood} wood`];
  if (recipe.cost.stone) chunks.push(`${recipe.cost.stone} stone`);
  if (recipe.cost.cap) chunks.push('1 pale cap');
  return chunks.join(' · ');
}

function drawTopBar(ctx, label, game, best) {
  const ash = game.ash;
  const valley = game.valley;
  drawPanel(ctx, 14, 12, 430, 66);
  drawHeart(ctx, 38, 40, 26, ash.hp > 0);
  drawBar(ctx, 56, 24, 180, 16, ash.hp / 100, COLORS.health, COLORS.healthBack);
  label(`Health ${Math.ceil(ash.hp)}`, 244, 38, 15, PARCHMENT, 'left');
  label('Hunger', 56, 62, 13, DIM, 'left');
  drawBar(ctx, 118, 52, 118, 12, ash.appetite / 100, COLORS.hunger, COLORS.hungerBack);
  label(`${Math.ceil(ash.appetite)}`, 244, 64, 13, PARCHMENT, 'left');

  // The clock: a small dial with the sun or moon on its arc, and the day.
  drawPanel(ctx, 456, 12, 250, 66);
  const dayFrac = valley.dayFraction();
  const dialX = 486;
  const dialY = 62;
  ctx.strokeStyle = DIM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 20, Math.PI, 0);
  ctx.stroke();
  const angle = Math.PI + dayFrac * Math.PI;
  const orbX = dialX + Math.cos(angle) * 20;
  const orbY = dialY + Math.sin(angle) * 20;
  ctx.fillStyle = valley.nightNow() ? '#e8ecf4' : COLORS.gold;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 7, 0, Math.PI * 2);
  ctx.fill();
  label(valley.clockText(), 516, 40, 17, PARCHMENT, 'left');
  label(valley.nightNow() ? 'Night — stay by the fire' : valley.duskNow() ? 'Dusk — night is coming' : 'Daylight — gather', 516, 62, 13, DIM, 'left');

  // Score, top right.
  drawPanel(ctx, VIEW_W - 234, 12, 220, 66);
  label(`Score ${game.points}`, VIEW_W - 220, 40, 18, PARCHMENT, 'left');
  label(`Best ${best}   ·   ${game.nightsLived} night${game.nightsLived === 1 ? '' : 's'} survived`, VIEW_W - 220, 62, 13, DIM, 'left');
}

function drawPack(ctx, label, game) {
  const ash = game.ash;
  const slots = [
    ['wood', ash.satchel.wood],
    ['stone', ash.satchel.stone],
    ['berry', ash.satchel.berry],
    ['cap', ash.satchel.cap],
    ['meat', ash.satchel.meat],
  ];
  const stripW = 344;
  const x = (VIEW_W - stripW) / 2;
  const y = VIEW_H - 58;
  drawPanel(ctx, x, y, stripW, 46);
  let slotX = x + 22;
  for (const [kind, count] of slots) {
    drawPackIcon(ctx, kind, slotX, y + 23, 24);
    label(String(count), slotX + 15, y + 30, 16, PARCHMENT, 'left');
    slotX += 64;
  }
}

function drawCraftPanel(ctx, label, game) {
  const ash = game.ash;
  const panelWidth = 460;
  const panelHeight = 236;
  const x = VIEW_W - panelWidth - 16;
  const y = 92;
  drawPanel(ctx, x, y, panelWidth, panelHeight);
  label('CRAFTING — press 1-4', x + 20, y + 30, 17, PARCHMENT, 'left', true);
  label('C to close', x + panelWidth - 20, y + 30, 13, DIM, 'right');
  let rowTop = y + 58;
  RECIPES.forEach((recipe, index) => {
    const canBuild = game.maker.canAfford(ash, recipe.key);
    ctx.fillStyle = canBuild ? PARCHMENT : '#8b7a5e';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${index + 1}  ${recipe.name}`, x + 20, rowTop);
    ctx.fillStyle = DIM;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(priceLine(recipe), x + 150, rowTop);
    ctx.fillStyle = DIM;
    ctx.fillText(recipe.blurb, x + 20, rowTop + 18);
    rowTop += 42;
  });
}

function drawPrompt(ctx, label, game) {
  const maker = game.maker;
  if (maker.noticeLeft > 0 && maker.notice) {
    label(maker.notice, VIEW_W / 2, VIEW_H - 88, 16, COLORS.gold, 'center');
    return;
  }
  if (game.mode !== SCREEN.play) return;
  // Right beside a lit fire, feeding it wins over harvesting a node.
  const fire = maker.fireNear(game.ash.x, 60);
  if (fire && fire.isLit) {
    label('Campfire — hold E to feed it a log', VIEW_W / 2, VIEW_H - 88, 16, PARCHMENT, 'center');
    return;
  }
  const node = game.nearNode;
  if (node) {
    label(game.valley.nodeHint(node), VIEW_W / 2, VIEW_H - 88, 16, PARCHMENT, 'center');
  }
}

function drawBanner(ctx, label, game) {
  if (!game.announcement || game.announcement.life <= 0) return;
  ctx.globalAlpha = Math.min(1, game.announcement.life);
  label(game.announcement.text, VIEW_W / 2, 150, 44, PARCHMENT, 'center', true);
  if (game.announcement.sub) label(game.announcement.sub, VIEW_W / 2, 184, 18, DIM, 'center');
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
    label(game.deathNote || 'Ash fell in the dark.', VIEW_W / 2, 258, 20, PARCHMENT, 'center', true);
    label('The valley forgets quickly. Try again.', VIEW_W / 2, 290, 16, DIM, 'center');
  }
  label(`Score ${game.points}   ·   Best ${Math.max(best, game.points)}`, VIEW_W / 2, 340, 18, PARCHMENT, 'center');
  label(`Days survived ${game.nightsLived}   ·   Gathered ${game.harvested}   ·   Built ${game.raised}   ·   Beasts driven off ${game.drivenOff}`, VIEW_W / 2, 372, 15, DIM, 'center');
  label('Press Enter or click to play again', VIEW_W / 2, 430, 18, COLORS.gold, 'center', true);
}

function drawJournalPanel(ctx, label, game) {
  const journal = game.journal;
  const quests = [...journal.openQuests(), ...journal.closedQuests()];
  const panelWidth = 560;
  const rowHeight = 46;
  const panelHeight = 84 + quests.length * rowHeight;
  const x = (VIEW_W - panelWidth) / 2;
  const y = (VIEW_H - panelHeight) / 2;
  drawPanel(ctx, x, y, panelWidth, panelHeight);
  label('FIELD JOURNAL', x + 20, y + 32, 17, PARCHMENT, 'left', true);
  label(journal.tallyLine(), x + panelWidth - 20, y + 32, 13, DIM, 'right');
  label('Tab to close', x + panelWidth - 20, y + 56, 13, DIM, 'right');
  let rowTop = y + 62;
  for (const quest of quests) {
    const mark = quest.done ? '✓ ' : '○ ';
    const titleColor = quest.done ? COLORS.gold : PARCHMENT;
    ctx.fillStyle = titleColor;
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${mark}${quest.title}`, x + 20, rowTop);
    ctx.fillStyle = DIM;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`+${quest.reward} pts · ${journal.progressLine(quest)}`, x + panelWidth - 20, rowTop);
    ctx.fillStyle = DIM;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(quest.blurb, x + 20, rowTop + 19);
    rowTop += rowHeight;
  }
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
  if (game.maker.isPanelOpen) drawCraftPanel(ctx, label, game);
  if (game.journal && game.journal.isOpen) drawJournalPanel(ctx, label, game);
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
