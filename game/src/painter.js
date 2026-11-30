// Emberfall — drawing only: the valley, its beasts and the hero in,
// pixels out. One purpose: paint the current state. The 1280x720 playfield is
// scaled to fit the window and centred; the camera scrolls the 3200-wide
// valley so danger shows before it arrives. Flat shapes, canvas gradients
// and text — no images, no network.

import { COLORS, FONTS, SCREEN, TUNE } from './tuning.js';
import { drawOverlay } from './overlay.js';

const STAGE_W = TUNE.view.width;
const STAGE_H = TUNE.view.height;
const WORLD_WIDTH = TUNE.world.width;

function bound(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function blendNum(a, b, ratio) {
  return a + (b - a) * ratio;
}

function blendColor(c1, c2, ratio) {
  const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
  const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
  return `rgb(${Math.round(blendNum(a[0], b[0], ratio))},${Math.round(blendNum(a[1], b[1], ratio))},${Math.round(blendNum(a[2], b[2], ratio))})`;
}

export function makePainter(canvas) {
  const pen = canvas.getContext('2d');
  const viewport = { scale: 1, x: 0, y: 0 };
  const fontMemo = new Map();

  function fitCanvas() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    viewport.scale = Math.min(width / STAGE_W, height / STAGE_H);
    viewport.x = (width - STAGE_W * viewport.scale) / 2;
    viewport.y = (height - STAGE_H * viewport.scale) / 2;
  }

  function write(text, x, y, size, color, align, serif) {
    const fontKey = `${size}|${serif ? 'serif' : 'ui'}`;
    if (!fontMemo.has(fontKey)) {
      fontMemo.set(fontKey, serif
        ? `bold ${size}px ${FONTS.serif}`
        : `${size}px ${FONTS.ui}`);
    }
    pen.font = fontMemo.get(fontKey);
    pen.fillStyle = color;
    pen.textAlign = align || 'left';
    pen.textBaseline = 'alphabetic';
    pen.fillText(text, x, y);
  }

  function drawSky(state, cam) {
    const gloom = state.valley.nightDepth();
    const isRaining = state.valley.weather === 'rain';
    const skyTop = blendColor(isRaining ? '#5d6a72' : '#7fb2d9', '#0a1226', gloom);
    const skyMid = blendColor(isRaining ? '#8a9494' : '#b8d4e8', '#16233d', gloom);
    const skyLow = blendColor(isRaining ? '#c9a06a' : '#f6c98a', '#2a2118', gloom);
    const gradient = pen.createLinearGradient(0, 0, 0, STAGE_H);
    gradient.addColorStop(0, skyTop);
    gradient.addColorStop(0.55, skyMid);
    gradient.addColorStop(1, skyLow);
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, STAGE_W, STAGE_H);

    const dayFrac = state.valley.dayFraction();
    if (dayFrac < TUNE.daylight) {
      // The sun arcs across the day sky.
      const dayT = dayFrac / TUNE.daylight;
      const screenX = 120 + dayT * (STAGE_W - 240);
      const screenY = 430 - Math.sin(dayT * Math.PI) * 330;
      const halo = pen.createRadialGradient(screenX, screenY, 8, screenX, screenY, 120);
      halo.addColorStop(0, 'rgba(255, 236, 170, 0.9)');
      halo.addColorStop(1, 'rgba(255, 236, 170, 0)');
      pen.fillStyle = halo;
      pen.fillRect(screenX - 120, screenY - 120, 240, 240);
      pen.fillStyle = '#ffedb0';
      pen.beginPath();
      pen.arc(screenX, screenY, 34, 0, Math.PI * 2);
      pen.fill();
    } else {
      // The moon takes over at night, with stars fading in.
      const dayT = (dayFrac - TUNE.daylight) / (1 - TUNE.daylight);
      const moonX = 120 + dayT * (STAGE_W - 240);
      const moonY = 400 - Math.sin(dayT * Math.PI) * 300;
      pen.fillStyle = '#e8ecf4';
      pen.beginPath();
      pen.arc(moonX, moonY, 26, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = 'rgba(160,170,190,0.5)';
      pen.beginPath();
      pen.arc(moonX - 8, moonY - 6, 6, 0, Math.PI * 2);
      pen.arc(moonX + 9, moonY + 8, 4, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = `rgba(255,255,255,${0.75 * gloom})`;
      for (let i = 0; i < 70; i += 1) {
        const screenX = (i * 173 + 41) % STAGE_W;
        const screenY = (i * 97 + 13) % 300;
        const r = (i % 3) * 0.5 + 0.7;
        pen.fillRect(screenX, screenY, r, r);
      }
    }

    // Drifting clouds, low and grey when it rains.
    pen.fillStyle = isRaining ? 'rgba(70, 78, 86, 0.85)' : `rgba(255, 255, 255, ${0.75 - gloom * 0.55})`;
    for (let i = 0; i < 6; i += 1) {
      const drift = 6 + i * 2;
      const cloudX = (((i * 397 + state.elapsed * drift - cam * 0.12) % (STAGE_W + 320)) + STAGE_W + 320) % (STAGE_W + 320) - 160;
      const cloudY = 52 + i * 26;
      pen.beginPath();
      pen.ellipse(cloudX, cloudY, 74, 18, 0, 0, Math.PI * 2);
      pen.ellipse(cloudX + 44, cloudY + 6, 52, 14, 0, 0, Math.PI * 2);
      pen.ellipse(cloudX - 46, cloudY + 7, 46, 12, 0, 0, Math.PI * 2);
      pen.fill();
    }

    // Birds crossing the daylight sky, so the middle of the frame lives.
    if (gloom < 0.5) {
      pen.strokeStyle = 'rgba(40, 44, 50, 0.75)';
      pen.lineWidth = 2;
      pen.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) {
        const birdX = (((i * 431 + state.elapsed * (22 + i * 6)) % (STAGE_W + 240)) + STAGE_W + 240) % (STAGE_W + 240) - 120;
        const birdY = 118 + i * 42 + Math.sin(state.elapsed * 0.9 + i * 2) * 9;
        const wingBeat = Math.sin(state.elapsed * 6 + i * 3) * 3;
        pen.beginPath();
        pen.moveTo(birdX - 9, birdY + wingBeat);
        pen.quadraticCurveTo(birdX - 3, birdY - 3, birdX, birdY);
        pen.quadraticCurveTo(birdX + 3, birdY - 3, birdX + 9, birdY + wingBeat);
        pen.stroke();
      }
    }
  }

  function drawRidges(cam) {
    // Two parallax ridges behind the playable ground.
    pen.fillStyle = '#5d6e52';
    pen.beginPath();
    pen.moveTo(0, 560);
    for (let x = 0; x <= STAGE_W; x += 32) {
      pen.lineTo(x, 520 + Math.sin((x + cam * 0.25) * 0.004) * 34);
    }
    pen.lineTo(STAGE_W, STAGE_H);
    pen.lineTo(0, STAGE_H);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#47573f';
    pen.beginPath();
    pen.moveTo(0, 590);
    for (let x = 0; x <= STAGE_W; x += 32) {
      pen.lineTo(x, 556 + Math.sin((x + cam * 0.45) * 0.006 + 2) * 26);
    }
    pen.lineTo(STAGE_W, STAGE_H);
    pen.lineTo(0, STAGE_H);
    pen.closePath();
    pen.fill();
    // Distant pines on the far ridge, for depth behind the playable ground.
    pen.fillStyle = '#3d4a35';
    for (let i = 0; i < 12; i += 1) {
      const worldX = i * 173 + 60;
      const screenX = (((worldX - cam * 0.25) % (STAGE_W + 160)) + STAGE_W + 160) % (STAGE_W + 160) - 80;
      const baseY = 556 + Math.sin((screenX + cam * 0.45) * 0.006 + 2) * 26 + 8;
      const pineH = 34 + (i % 3) * 12;
      pen.beginPath();
      pen.moveTo(screenX - 14, baseY);
      pen.lineTo(screenX, baseY - pineH);
      pen.lineTo(screenX + 14, baseY);
      pen.closePath();
      pen.fill();
    }
  }

  function drawGround(state, cam) {
    const valley = state.valley;
    pen.beginPath();
    pen.moveTo(0, STAGE_H);
    for (let x = 0; x <= STAGE_W; x += 16) {
      pen.lineTo(x, valley.groundHeight(x + cam));
    }
    pen.lineTo(STAGE_W, STAGE_H);
    pen.closePath();
    const gradient = pen.createLinearGradient(0, 480, 0, STAGE_H);
    gradient.addColorStop(0, '#6d7a4a');
    gradient.addColorStop(1, '#3d4a2e');
    pen.fillStyle = gradient;
    pen.fill();
    // Grass tufts and pebbles, seeded so they never move.
    for (let i = 0; i < 130; i += 1) {
      const worldX = (i * 211 + 37) % WORLD_WIDTH;
      const screenX = worldX - cam;
      if (screenX < -10 || screenX > STAGE_W + 10) continue;
      const groundY = valley.groundHeight(worldX);
      if (i % 3 === 0) {
        pen.strokeStyle = '#54663a';
        pen.lineWidth = 2;
        pen.beginPath();
        pen.moveTo(screenX, groundY);
        pen.lineTo(screenX - 4, groundY - 9);
        pen.moveTo(screenX + 3, groundY);
        pen.lineTo(screenX + 6, groundY - 11);
        pen.stroke();
      } else if (i % 5 === 0) {
        pen.fillStyle = '#7a6a55';
        pen.beginPath();
        pen.ellipse(screenX, groundY - 2, 5, 3, 0, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }

  function drawNode(state, node, cam) {
    const screenX = node.x - cam;
    if (screenX < -120 || screenX > STAGE_W + 120) return;
    const groundY = node.y;
    const swayAmt = Math.sin(state.elapsed * 1.2 + node.swayPhase) * 2;
    if (node.kind === 'pine') {
      pen.fillStyle = '#5a4128';
      pen.fillRect(screenX - 5 * node.size, groundY - 46 * node.size, 10 * node.size, 46 * node.size);
      pen.fillStyle = node.stripped ? '#4c5a3c' : '#3f5a34';
      for (let tier = 0; tier < 3; tier += 1) {
        const tierW = (58 - tier * 14) * node.size;
        const tierY = groundY - 40 * node.size - tier * 30 * node.size;
        pen.beginPath();
        pen.moveTo(screenX + swayAmt * (tier + 1) * 0.4 - tierW / 2, tierY);
        pen.lineTo(screenX + swayAmt * (tier + 1) * 0.4, tierY - 40 * node.size);
        pen.lineTo(screenX + swayAmt * (tier + 1) * 0.4 + tierW / 2, tierY);
        pen.closePath();
        pen.fill();
      }
      if (node.stripped) {
        pen.strokeStyle = '#8a6a42';
        pen.lineWidth = 3;
        pen.beginPath();
        pen.moveTo(screenX - 14, groundY - 30);
        pen.lineTo(screenX + 14, groundY - 44);
        pen.stroke();
      }
    } else if (node.kind === 'stone') {
      pen.fillStyle = '#8b8d90';
      pen.beginPath();
      pen.moveTo(screenX - 26 * node.size, groundY);
      pen.lineTo(screenX - 18 * node.size, groundY - 30 * node.size);
      pen.lineTo(screenX + 6 * node.size, groundY - 38 * node.size);
      pen.lineTo(screenX + 26 * node.size, groundY - 12 * node.size);
      pen.lineTo(screenX + 22 * node.size, groundY);
      pen.closePath();
      pen.fill();
      pen.fillStyle = '#a9abae';
      pen.beginPath();
      pen.moveTo(screenX - 18 * node.size, groundY - 30 * node.size);
      pen.lineTo(screenX + 6 * node.size, groundY - 38 * node.size);
      pen.lineTo(screenX + 2 * node.size, groundY - 14 * node.size);
      pen.closePath();
      pen.fill();
      if (node.stripped) {
        pen.fillStyle = '#6f7073';
        pen.beginPath();
        pen.ellipse(screenX, groundY - 6, 12, 5, 0, 0, Math.PI * 2);
        pen.fill();
      }
    } else if (node.kind === 'berry') {
      pen.fillStyle = '#2f5230';
      pen.beginPath();
      pen.ellipse(screenX, groundY - 14 * node.size, 34 * node.size, 20 * node.size, 0, 0, Math.PI * 2);
      pen.ellipse(screenX - 18 * node.size, groundY - 8 * node.size, 20 * node.size, 12 * node.size, 0, 0, Math.PI * 2);
      pen.fill();
      if (!node.stripped) {
        pen.fillStyle = '#d84a5a';
        for (let i = 0; i < 6; i += 1) {
          pen.beginPath();
          pen.arc(screenX - 22 + i * 9, groundY - 22 + (i % 2) * 10, 3.4, 0, Math.PI * 2);
          pen.fill();
        }
      }
    } else {
      // Pale cap mushroom.
      pen.fillStyle = '#e8ddc4';
      pen.fillRect(screenX - 3, groundY - 16 * node.size, 6, 16 * node.size);
      pen.fillStyle = node.stripped ? '#9a8a6a' : '#c9b8d8';
      pen.beginPath();
      pen.arc(screenX, groundY - 16 * node.size, 13 * node.size, Math.PI, 0);
      pen.closePath();
      pen.fill();
      pen.fillStyle = '#f3e6c8';
      pen.beginPath();
      pen.arc(screenX - 5, groundY - 22 * node.size, 2, 0, Math.PI * 2);
      pen.arc(screenX + 4, groundY - 26 * node.size, 2, 0, Math.PI * 2);
      pen.fill();
    }
  }

  function drawFire(structure, cam) {
    const screenX = structure.x - cam;
    const groundY = structure.y;
    pen.fillStyle = '#8b8d90';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      pen.beginPath();
      pen.arc(screenX + Math.cos(a) * 22, groundY - 4 + Math.sin(a) * 3, 5, 0, Math.PI * 2);
      pen.fill();
    }
    pen.strokeStyle = '#5a4128';
    pen.lineWidth = 6;
    pen.beginPath();
    pen.moveTo(screenX - 16, groundY - 6);
    pen.lineTo(screenX + 16, groundY - 12);
    pen.moveTo(screenX + 16, groundY - 6);
    pen.lineTo(screenX - 16, groundY - 12);
    pen.stroke();
    if (!structure.isLit) return;
    const flickerAmt = Math.sin(structure.flickerPhase) * 0.5 + Math.sin(structure.flickerPhase * 2.7) * 0.5;
    const halo = pen.createRadialGradient(screenX, groundY - 18, 6, screenX, groundY - 18, 130);
    halo.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
    halo.addColorStop(1, 'rgba(255, 170, 60, 0)');
    pen.fillStyle = halo;
    pen.fillRect(screenX - 130, groundY - 150, 260, 260);
    // A low fire burns low: the flame scales with fuel.
    const flameH = 0.45 + 0.55 * Math.min(1, structure.fuelLeft);
    pen.fillStyle = '#ff7a2a';
    pen.beginPath();
    pen.moveTo(screenX - 13, groundY - 8);
    pen.quadraticCurveTo(screenX - 16, groundY - 34 * flameH - flickerAmt * 4, screenX + flickerAmt * 3, groundY - 46 * flameH - flickerAmt * 6);
    pen.quadraticCurveTo(screenX + 16, groundY - 34 * flameH, screenX + 13, groundY - 8);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#ffd23d';
    pen.beginPath();
    pen.moveTo(screenX - 7, groundY - 8);
    pen.quadraticCurveTo(screenX - 8, groundY - 26 * flameH - flickerAmt * 3, screenX + flickerAmt * 2, groundY - 32 * flameH - flickerAmt * 4);
    pen.quadraticCurveTo(screenX + 8, groundY - 26 * flameH, screenX + 7, groundY - 8);
    pen.closePath();
    pen.fill();
  }

  function drawStructure(state, structure, cam) {
    const screenX = structure.x - cam;
    if (screenX < -160 || screenX > STAGE_W + 160) return;
    if (structure.kind === 'fire') {
      drawFire(structure, cam);
      return;
    }
    if (structure.kind === 'wall') {
      pen.strokeStyle = '#7a5a34';
      pen.lineWidth = 7;
      pen.lineCap = 'round';
      for (let i = 0; i < 5; i += 1) {
        const postX = screenX - 36 + i * 18;
        const tilt = (i - 2) * 2;
        pen.beginPath();
        pen.moveTo(postX, structure.y);
        pen.lineTo(postX + tilt, structure.y - 52);
        pen.stroke();
      }
      pen.strokeStyle = '#5a4128';
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(screenX - 42, structure.y - 34);
      pen.lineTo(screenX + 42, structure.y - 34);
      pen.stroke();
      return;
    }
    // Lean-to shelter.
    pen.fillStyle = '#6b4a2a';
    pen.fillRect(screenX - 52, structure.y - 58, 104, 8);
    pen.strokeStyle = '#7a5a34';
    pen.lineWidth = 6;
    for (let i = 0; i < 6; i += 1) {
      const postX = screenX - 48 + i * 19;
      pen.beginPath();
      pen.moveTo(postX, structure.y - 56);
      pen.lineTo(postX + 14, structure.y);
      pen.stroke();
    }
    pen.fillStyle = '#8a6a42';
    pen.fillRect(screenX - 52, structure.y - 10, 104, 10);
  }

  function drawWolf(beast, cam) {
    const screenX = beast.x - cam;
    const groundY = beast.y;
    const bounce = Math.sin(beast.gaitPhase) * 3;
    const fade = beast.isDead ? Math.max(0, beast.fadeLeft || 0) : 1;
    pen.save();
    pen.globalAlpha = fade;
    pen.translate(screenX, groundY);
    pen.scale(beast.heading, 1);
    // Tail, body, head, ears, legs.
    pen.strokeStyle = '#2c2f38';
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(-28, -26);
    pen.quadraticCurveTo(-44, -34 - bounce, -46, -18);
    pen.stroke();
    pen.fillStyle = '#3a3e48';
    pen.beginPath();
    pen.ellipse(-2, -22 + bounce * 0.3, 32, 16, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#434753';
    pen.beginPath();
    pen.ellipse(26, -30 + bounce * 0.3, 15, 11, 0, 0, Math.PI * 2);
    pen.fill();
    pen.beginPath();
    pen.moveTo(18, -40);
    pen.lineTo(22, -52);
    pen.lineTo(28, -40);
    pen.closePath();
    pen.moveTo(30, -40);
    pen.lineTo(34, -52);
    pen.lineTo(38, -40);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#2c2f38';
    pen.beginPath();
    pen.moveTo(38, -30);
    pen.lineTo(48, -26);
    pen.lineTo(38, -24);
    pen.closePath();
    pen.fill();
    // Glowing eyes — the thing you see first in the dark.
    pen.fillStyle = beast.famished ? '#ff5a3c' : '#ffb43d';
    pen.beginPath();
    pen.arc(30, -33, 2.6, 0, Math.PI * 2);
    pen.arc(24, -33, 2.2, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = '#2c2f38';
    pen.lineWidth = 5;
    const strideSwing = Math.sin(beast.gaitPhase) * 7;
    pen.beginPath();
    pen.moveTo(-18, -12);
    pen.lineTo(-18 + strideSwing, 0);
    pen.moveTo(-6, -12);
    pen.lineTo(-6 - strideSwing, 0);
    pen.moveTo(8, -12);
    pen.lineTo(8 + strideSwing, 0);
    pen.moveTo(20, -12);
    pen.lineTo(20 - strideSwing, 0);
    pen.stroke();
    pen.restore();
  }

  function drawBoar(beast, cam) {
    const screenX = beast.x - cam;
    const groundY = beast.y;
    const bounce = Math.sin(beast.gaitPhase) * 2;
    const fade = beast.isDead ? Math.max(0, beast.fadeLeft || 0) : 1;
    pen.save();
    pen.globalAlpha = fade;
    pen.translate(screenX, groundY);
    pen.scale(beast.heading, 1);
    pen.fillStyle = '#6e4a2f';
    pen.beginPath();
    pen.ellipse(0, -20 + bounce * 0.3, 30, 17, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#7d5636';
    pen.beginPath();
    pen.ellipse(28, -24 + bounce * 0.3, 12, 10, 0, 0, Math.PI * 2);
    pen.fill();
    // Snout and tusks.
    pen.fillStyle = '#8a6242';
    pen.beginPath();
    pen.ellipse(39, -22, 6, 5, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#f3e6c8';
    pen.beginPath();
    pen.moveTo(36, -18);
    pen.lineTo(42, -12);
    pen.lineTo(44, -18);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#3a2418';
    pen.beginPath();
    pen.moveTo(18, -34);
    pen.lineTo(20, -44);
    pen.lineTo(26, -34);
    pen.closePath();
    pen.fill();
    // Bristle ridge.
    pen.strokeStyle = '#3a2418';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(-24, -34);
    pen.quadraticCurveTo(0, -44, 22, -34);
    pen.stroke();
    pen.fillStyle = '#241a12';
    pen.beginPath();
    pen.arc(30, -27, 2.4, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = '#4a3420';
    pen.lineWidth = 5;
    const strideSwing = Math.sin(beast.gaitPhase) * 6;
    pen.beginPath();
    pen.moveTo(-18, -10);
    pen.lineTo(-18 + strideSwing, 0);
    pen.moveTo(-6, -10);
    pen.lineTo(-6 - strideSwing, 0);
    pen.moveTo(8, -10);
    pen.lineTo(8 + strideSwing, 0);
    pen.moveTo(20, -10);
    pen.lineTo(20 - strideSwing, 0);
    pen.stroke();
    pen.restore();
  }

  function drawHero(state, cam) {
    const hero = state.ash;
    const screenX = hero.x - cam;
    const groundY = hero.y;
    const bounce = hero.isMoving ? Math.abs(Math.sin(hero.stepCycle)) * 3 : 0;
    const blink = hero.graceLeft > 0 && Math.floor(state.elapsed * 12) % 2 === 0;
    pen.save();
    if (blink) pen.globalAlpha = 0.45;
    pen.translate(screenX, groundY - bounce);
    pen.scale(hero.heading, 1);
    // Legs.
    pen.strokeStyle = '#3a2c1e';
    pen.lineWidth = 6;
    pen.lineCap = 'round';
    const strideSwing = hero.isMoving ? Math.sin(hero.stepCycle) * 10 : 0;
    pen.beginPath();
    pen.moveTo(-2, -26);
    pen.lineTo(-2 + strideSwing, 0);
    pen.moveTo(2, -26);
    pen.lineTo(2 - strideSwing, 0);
    pen.stroke();
    // Cloak.
    pen.fillStyle = hero.painFlash > 0 ? '#a33a2e' : '#4a5d7a';
    pen.beginPath();
    pen.moveTo(-14, -58);
    pen.quadraticCurveTo(-18, -30, -13, -24);
    pen.lineTo(13, -24);
    pen.quadraticCurveTo(18, -30, 14, -58);
    pen.closePath();
    pen.fill();
    // Belt and satchel.
    pen.fillStyle = '#6b4a2a';
    pen.fillRect(-13, -34, 26, 4);
    pen.fillStyle = '#8a6a42';
    pen.fillRect(-16, -30, 9, 11);
    // Hooded head.
    pen.fillStyle = '#3d4f66';
    pen.beginPath();
    pen.arc(0, -64, 11, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#f3e6c8';
    pen.beginPath();
    pen.arc(4, -63, 5.5, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = '#1d1a16';
    pen.beginPath();
    pen.arc(6, -64, 1.6, 0, Math.PI * 2);
    pen.fill();
    // Hatchet, raised while swinging.
    const swingArc = hero.isSwinging ? Math.sin((1 - hero.swingTime / TUNE.hero.swingSeconds) * Math.PI) : 0;
    const armTilt = -0.6 - swingArc * 1.6;
    pen.save();
    pen.translate(10, -46);
    pen.rotate(armTilt);
    pen.strokeStyle = '#6b4a2a';
    pen.lineWidth = 4;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(20, -4);
    pen.stroke();
    pen.fillStyle = '#b8bcc2';
    pen.beginPath();
    pen.moveTo(18, -10);
    pen.lineTo(30, -6);
    pen.lineTo(18, 0);
    pen.closePath();
    pen.fill();
    pen.restore();
    // Torch flame in the off hand.
    if (hero.hasTorch) {
      const flickerAmt = Math.sin(state.elapsed * 11) * 2;
      const halo = pen.createRadialGradient(-14, -52, 4, -14, -52, 70);
      halo.addColorStop(0, 'rgba(255, 170, 60, 0.45)');
      halo.addColorStop(1, 'rgba(255, 170, 60, 0)');
      pen.fillStyle = halo;
      pen.fillRect(-84, -122, 140, 140);
      pen.strokeStyle = '#5a4128';
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(-12, -46);
      pen.lineTo(-16, -58);
      pen.stroke();
      pen.fillStyle = '#ff7a2a';
      pen.beginPath();
      pen.moveTo(-20, -58);
      pen.quadraticCurveTo(-22, -72 - flickerAmt, -16 + flickerAmt, -78 - flickerAmt * 2);
      pen.quadraticCurveTo(-10, -70, -12, -58);
      pen.closePath();
      pen.fill();
    }
    pen.restore();

    // Channelling progress ring above the hero.
    if (hero.focusNode && hero.focusTime > 0) {
      const frac = hero.focusTime / TUNE.hero.channelSeconds;
      pen.strokeStyle = 'rgba(243, 230, 200, 0.35)';
      pen.lineWidth = 5;
      pen.beginPath();
      pen.arc(screenX, groundY - 92, 14, 0, Math.PI * 2);
      pen.stroke();
      pen.strokeStyle = COLORS.gold;
      pen.beginPath();
      pen.arc(screenX, groundY - 92, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      pen.stroke();
    }
  }

  function drawDrift(state, cam) {
    const valley = state.valley;
    // Rain streaks.
    if (valley.weather === 'rain') {
      pen.strokeStyle = 'rgba(180, 200, 220, 0.5)';
      pen.lineWidth = 1.5;
      pen.beginPath();
      for (let i = 0; i < 90; i += 1) {
        const rainX = ((i * 137 + state.elapsed * 420) % (STAGE_W + 40)) - 20;
        const rainY = ((i * 251 + state.elapsed * 620) % (STAGE_H + 40)) - 20;
        pen.moveTo(rainX, rainY);
        pen.lineTo(rainX - 6, rainY + 16);
      }
      pen.stroke();
    }
    // Fireflies at night, drifting over the grass.
    if (valley.nightDepth() > 0.4) {
      for (let i = 0; i < 22; i += 1) {
        const worldX = (i * 173 + 90) % WORLD_WIDTH;
        const screenX = worldX - cam;
        if (screenX < 0 || screenX > STAGE_W) continue;
        const groundY = valley.groundHeight(worldX) - 30 - ((i * 61) % 90);
        const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 1.4 + i));
        const flyX = screenX + Math.sin(state.elapsed * 0.7 + i * 2) * 12;
        pen.fillStyle = `rgba(190, 255, 140, ${0.75 * twinkle})`;
        pen.beginPath();
        pen.arc(flyX, groundY, 2.2, 0, Math.PI * 2);
        pen.fill();
      }
    }
    // Embers rising from every lit campfire.
    for (const built of state.maker.structures) {
      if (built.kind !== 'fire' || !built.isLit) continue;
      const screenX = built.x - cam;
      for (let i = 0; i < 8; i += 1) {
        const rise = ((state.elapsed * 0.5 + i / 8) % 1);
        const emberX = screenX + Math.sin(i * 7 + state.elapsed) * 8;
        const emberY = built.y - 20 - rise * 70;
        pen.fillStyle = `rgba(255, ${140 + Math.floor(rise * 80)}, 40, ${0.8 * (1 - rise)})`;
        pen.fillRect(emberX, emberY, 2.5, 2.5);
      }
    }
    // Floating pickup / score text, outlined so it reads on any sky.
    for (const floater of state.driftText) {
      const screenX = floater.x - cam;
      pen.globalAlpha = Math.max(0, floater.life);
      pen.font = `bold 20px ${FONTS.serif}`;
      pen.textAlign = 'center';
      pen.strokeStyle = 'rgba(20, 16, 10, 0.85)';
      pen.lineWidth = 4;
      pen.strokeText(floater.text, screenX, floater.y);
      pen.fillStyle = floater.color;
      pen.fillText(floater.text, screenX, floater.y);
      pen.globalAlpha = 1;
    }
  }

  function drawNightVeil(state, cam) {
    const gloom = state.valley.nightDepth();
    if (gloom <= 0) return;
    pen.fillStyle = `rgba(6, 10, 26, ${gloom * 0.52})`;
    pen.fillRect(0, 0, STAGE_W, STAGE_H);
    // Warm light pools: campfires and the torch push the dark back.
    pen.save();
    pen.globalCompositeOperation = 'lighter';
    for (const built of state.maker.structures) {
      if (built.kind !== 'fire' || !built.isLit) continue;
      const screenX = built.x - cam;
      const flickerAmt = 1 + Math.sin(built.flickerPhase) * 0.06;
      const halo = pen.createRadialGradient(screenX, built.y - 20, 10, screenX, built.y - 20, 250 * flickerAmt);
      halo.addColorStop(0, 'rgba(255, 150, 50, 0.28)');
      halo.addColorStop(1, 'rgba(255, 150, 50, 0)');
      pen.fillStyle = halo;
      pen.fillRect(screenX - 260, built.y - 280, 520, 520);
    }
    if (state.ash.hasTorch) {
      const screenX = state.ash.x - cam;
      const halo = pen.createRadialGradient(screenX, state.ash.y - 50, 10, screenX, state.ash.y - 50, 190);
      halo.addColorStop(0, 'rgba(255, 170, 70, 0.26)');
      halo.addColorStop(1, 'rgba(255, 170, 70, 0)');
      pen.fillStyle = halo;
      pen.fillRect(screenX - 200, state.ash.y - 250, 400, 400);
    }
    pen.restore();
  }

  function render(screenName, state, bestScore) {
    fitCanvas();
    pen.setTransform(viewport.scale, 0, 0, viewport.scale, viewport.x, viewport.y);
    const shake = state.ash.painFlash > 0 ? (Math.random() - 0.5) * 5 : 0;
    const cam = bound(state.ash.x - STAGE_W / 2, 0, WORLD_WIDTH - STAGE_W) + shake;
    state.camX = cam;

    drawSky(state, cam);
    drawRidges(cam);
    drawGround(state, cam);
    for (const node of state.valley.nodes) drawNode(state, node, cam);
    for (const built of state.maker.structures) drawStructure(state, built, cam);
    for (const beast of state.beastPack.list) {
      if (beast.kind === 'wolf') drawWolf(beast, cam);
      else drawBoar(beast, cam);
    }
    drawHero(state, cam);
    drawDrift(state, cam);
    drawNightVeil(state, cam);

    drawOverlay(pen, write, state, screenName, bestScore);
  }

  return { render };
}
