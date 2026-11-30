// Emberfall — drawing only: the valley, its beasts and the hero in,
// pixels out. One job: paint the current state. The 1280x720 playfield is
// scaled to fit the window and centred; the camera scrolls the 3200-wide
// valley so danger shows before it arrives. Flat shapes, canvas gradients
// and text — no images, no network.

import { COLORS, FONTS, SCREEN, TUNE } from './tuning.js';
import { drawOverlay } from './overlay.js';

const VIEW_W = TUNE.view.width;
const VIEW_H = TUNE.view.height;
const WORLD_W = TUNE.world.width;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mix(c1, c2, t) {
  const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
  const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fontCache = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW_W, height / VIEW_H);
    view.x = (width - VIEW_W * view.scale) / 2;
    view.y = (height - VIEW_H * view.scale) / 2;
  }

  function label(value, x, y, size, color, align, serif) {
    const key = `${size}|${serif ? 'serif' : 'ui'}`;
    if (!fontCache.has(key)) {
      fontCache.set(key, serif
        ? `bold ${size}px ${FONTS.serif}`
        : `${size}px ${FONTS.ui}`);
    }
    ctx.font = fontCache.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function paintSky(game, camX) {
    const dark = game.vale.darkness();
    const raining = game.vale.weather === 'rain';
    const top = mix(raining ? '#5d6a72' : '#7fb2d9', '#0a1226', dark);
    const mid = mix(raining ? '#8a9494' : '#b8d4e8', '#16233d', dark);
    const low = mix(raining ? '#c9a06a' : '#f6c98a', '#2a2118', dark);
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, top);
    grad.addColorStop(0.55, mid);
    grad.addColorStop(1, low);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    const f = game.vale.dayFrac();
    if (f < TUNE.daylight) {
      // The sun arcs across the day sky.
      const t = f / TUNE.daylight;
      const sx = 120 + t * (VIEW_W - 240);
      const sy = 430 - Math.sin(t * Math.PI) * 330;
      const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 120);
      glow.addColorStop(0, 'rgba(255, 236, 170, 0.9)');
      glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 120, sy - 120, 240, 240);
      ctx.fillStyle = '#ffedb0';
      ctx.beginPath();
      ctx.arc(sx, sy, 34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // The moon takes over at night, with stars fading in.
      const t = (f - TUNE.daylight) / (1 - TUNE.daylight);
      const mx = 120 + t * (VIEW_W - 240);
      const my = 400 - Math.sin(t * Math.PI) * 300;
      ctx.fillStyle = '#e8ecf4';
      ctx.beginPath();
      ctx.arc(mx, my, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,170,190,0.5)';
      ctx.beginPath();
      ctx.arc(mx - 8, my - 6, 6, 0, Math.PI * 2);
      ctx.arc(mx + 9, my + 8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${0.75 * dark})`;
      for (let i = 0; i < 70; i += 1) {
        const sx = (i * 173 + 41) % VIEW_W;
        const sy = (i * 97 + 13) % 300;
        const r = (i % 3) * 0.5 + 0.7;
        ctx.fillRect(sx, sy, r, r);
      }
    }

    // Drifting clouds, low and grey when it rains.
    ctx.fillStyle = raining ? 'rgba(70, 78, 86, 0.85)' : `rgba(255, 255, 255, ${0.75 - dark * 0.55})`;
    for (let i = 0; i < 6; i += 1) {
      const speed = 6 + i * 2;
      const cx = (((i * 397 + game.time * speed - camX * 0.12) % (VIEW_W + 320)) + VIEW_W + 320) % (VIEW_W + 320) - 160;
      const cy = 52 + i * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 74, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 6, 52, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 46, cy + 7, 46, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Birds crossing the daylight sky, so the middle of the frame lives.
    if (dark < 0.5) {
      ctx.strokeStyle = 'rgba(40, 44, 50, 0.75)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) {
        const bx = (((i * 431 + game.time * (22 + i * 6)) % (VIEW_W + 240)) + VIEW_W + 240) % (VIEW_W + 240) - 120;
        const by = 118 + i * 42 + Math.sin(game.time * 0.9 + i * 2) * 9;
        const flap = Math.sin(game.time * 6 + i * 3) * 3;
        ctx.beginPath();
        ctx.moveTo(bx - 9, by + flap);
        ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
        ctx.stroke();
      }
    }
  }

  function paintRidges(camX) {
    // Two parallax ridges behind the playable ground.
    ctx.fillStyle = '#5d6e52';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    for (let x = 0; x <= VIEW_W; x += 32) {
      ctx.lineTo(x, 520 + Math.sin((x + camX * 0.25) * 0.004) * 34);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.lineTo(0, VIEW_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#47573f';
    ctx.beginPath();
    ctx.moveTo(0, 590);
    for (let x = 0; x <= VIEW_W; x += 32) {
      ctx.lineTo(x, 556 + Math.sin((x + camX * 0.45) * 0.006 + 2) * 26);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.lineTo(0, VIEW_H);
    ctx.closePath();
    ctx.fill();
    // Distant pines on the far ridge, for depth behind the playable ground.
    ctx.fillStyle = '#3d4a35';
    for (let i = 0; i < 12; i += 1) {
      const wx = i * 173 + 60;
      const sx = (((wx - camX * 0.25) % (VIEW_W + 160)) + VIEW_W + 160) % (VIEW_W + 160) - 80;
      const base = 556 + Math.sin((sx + camX * 0.45) * 0.006 + 2) * 26 + 8;
      const h = 34 + (i % 3) * 12;
      ctx.beginPath();
      ctx.moveTo(sx - 14, base);
      ctx.lineTo(sx, base - h);
      ctx.lineTo(sx + 14, base);
      ctx.closePath();
      ctx.fill();
    }
  }

  function paintGround(game, camX) {
    const vale = game.vale;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 16) {
      ctx.lineTo(x, vale.groundAt(x + camX));
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 480, 0, VIEW_H);
    grad.addColorStop(0, '#6d7a4a');
    grad.addColorStop(1, '#3d4a2e');
    ctx.fillStyle = grad;
    ctx.fill();
    // Grass tufts and pebbles, seeded so they never move.
    for (let i = 0; i < 130; i += 1) {
      const wx = (i * 211 + 37) % WORLD_W;
      const sx = wx - camX;
      if (sx < -10 || sx > VIEW_W + 10) continue;
      const gy = vale.groundAt(wx);
      if (i % 3 === 0) {
        ctx.strokeStyle = '#54663a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, gy);
        ctx.lineTo(sx - 4, gy - 9);
        ctx.moveTo(sx + 3, gy);
        ctx.lineTo(sx + 6, gy - 11);
        ctx.stroke();
      } else if (i % 5 === 0) {
        ctx.fillStyle = '#7a6a55';
        ctx.beginPath();
        ctx.ellipse(sx, gy - 2, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function paintNode(game, node, camX) {
    const sx = node.x - camX;
    if (sx < -120 || sx > VIEW_W + 120) return;
    const gy = node.y;
    const sway = Math.sin(game.time * 1.2 + node.sway) * 2;
    if (node.kind === 'pine') {
      ctx.fillStyle = '#5a4128';
      ctx.fillRect(sx - 5 * node.size, gy - 46 * node.size, 10 * node.size, 46 * node.size);
      ctx.fillStyle = node.taken ? '#4c5a3c' : '#3f5a34';
      for (let layer = 0; layer < 3; layer += 1) {
        const w = (58 - layer * 14) * node.size;
        const y = gy - 40 * node.size - layer * 30 * node.size;
        ctx.beginPath();
        ctx.moveTo(sx + sway * (layer + 1) * 0.4 - w / 2, y);
        ctx.lineTo(sx + sway * (layer + 1) * 0.4, y - 40 * node.size);
        ctx.lineTo(sx + sway * (layer + 1) * 0.4 + w / 2, y);
        ctx.closePath();
        ctx.fill();
      }
      if (node.taken) {
        ctx.strokeStyle = '#8a6a42';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx - 14, gy - 30);
        ctx.lineTo(sx + 14, gy - 44);
        ctx.stroke();
      }
    } else if (node.kind === 'stone') {
      ctx.fillStyle = '#8b8d90';
      ctx.beginPath();
      ctx.moveTo(sx - 26 * node.size, gy);
      ctx.lineTo(sx - 18 * node.size, gy - 30 * node.size);
      ctx.lineTo(sx + 6 * node.size, gy - 38 * node.size);
      ctx.lineTo(sx + 26 * node.size, gy - 12 * node.size);
      ctx.lineTo(sx + 22 * node.size, gy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a9abae';
      ctx.beginPath();
      ctx.moveTo(sx - 18 * node.size, gy - 30 * node.size);
      ctx.lineTo(sx + 6 * node.size, gy - 38 * node.size);
      ctx.lineTo(sx + 2 * node.size, gy - 14 * node.size);
      ctx.closePath();
      ctx.fill();
      if (node.taken) {
        ctx.fillStyle = '#6f7073';
        ctx.beginPath();
        ctx.ellipse(sx, gy - 6, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (node.kind === 'berry') {
      ctx.fillStyle = '#2f5230';
      ctx.beginPath();
      ctx.ellipse(sx, gy - 14 * node.size, 34 * node.size, 20 * node.size, 0, 0, Math.PI * 2);
      ctx.ellipse(sx - 18 * node.size, gy - 8 * node.size, 20 * node.size, 12 * node.size, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!node.taken) {
        ctx.fillStyle = '#d84a5a';
        for (let i = 0; i < 6; i += 1) {
          ctx.beginPath();
          ctx.arc(sx - 22 + i * 9, gy - 22 + (i % 2) * 10, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Pale cap mushroom.
      ctx.fillStyle = '#e8ddc4';
      ctx.fillRect(sx - 3, gy - 16 * node.size, 6, 16 * node.size);
      ctx.fillStyle = node.taken ? '#9a8a6a' : '#c9b8d8';
      ctx.beginPath();
      ctx.arc(sx, gy - 16 * node.size, 13 * node.size, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3e6c8';
      ctx.beginPath();
      ctx.arc(sx - 5, gy - 22 * node.size, 2, 0, Math.PI * 2);
      ctx.arc(sx + 4, gy - 26 * node.size, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function paintFire(s, camX) {
    const sx = s.x - camX;
    const gy = s.y;
    ctx.fillStyle = '#8b8d90';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 22, gy - 4 + Math.sin(a) * 3, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5a4128';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx - 16, gy - 6);
    ctx.lineTo(sx + 16, gy - 12);
    ctx.moveTo(sx + 16, gy - 6);
    ctx.lineTo(sx - 16, gy - 12);
    ctx.stroke();
    if (!s.lit) return;
    const flick = Math.sin(s.flicker) * 0.5 + Math.sin(s.flicker * 2.7) * 0.5;
    const glow = ctx.createRadialGradient(sx, gy - 18, 6, sx, gy - 18, 130);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 130, gy - 150, 260, 260);
    // A low fire burns low: the flame scales with fuel.
    const flame = 0.45 + 0.55 * Math.min(1, s.fuel);
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(sx - 13, gy - 8);
    ctx.quadraticCurveTo(sx - 16, gy - 34 * flame - flick * 4, sx + flick * 3, gy - 46 * flame - flick * 6);
    ctx.quadraticCurveTo(sx + 16, gy - 34 * flame, sx + 13, gy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.moveTo(sx - 7, gy - 8);
    ctx.quadraticCurveTo(sx - 8, gy - 26 * flame - flick * 3, sx + flick * 2, gy - 32 * flame - flick * 4);
    ctx.quadraticCurveTo(sx + 8, gy - 26 * flame, sx + 7, gy - 8);
    ctx.closePath();
    ctx.fill();
  }

  function paintStructure(game, s, camX) {
    const sx = s.x - camX;
    if (sx < -160 || sx > VIEW_W + 160) return;
    if (s.kind === 'fire') {
      paintFire(s, camX);
      return;
    }
    if (s.kind === 'wall') {
      ctx.strokeStyle = '#7a5a34';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i += 1) {
        const px = sx - 36 + i * 18;
        const lean = (i - 2) * 2;
        ctx.beginPath();
        ctx.moveTo(px, s.y);
        ctx.lineTo(px + lean, s.y - 52);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5a4128';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx - 42, s.y - 34);
      ctx.lineTo(sx + 42, s.y - 34);
      ctx.stroke();
      return;
    }
    // Lean-to shelter.
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(sx - 52, s.y - 58, 104, 8);
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 6;
    for (let i = 0; i < 6; i += 1) {
      const px = sx - 48 + i * 19;
      ctx.beginPath();
      ctx.moveTo(px, s.y - 56);
      ctx.lineTo(px + 14, s.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(sx - 52, s.y - 10, 104, 10);
  }

  function paintWolf(b, camX) {
    const sx = b.x - camX;
    const gy = b.y;
    const bob = Math.sin(b.runPhase) * 3;
    const alpha = b.dead ? Math.max(0, b.deathLeft || 0) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, gy);
    ctx.scale(b.facing, 1);
    // Tail, body, head, ears, legs.
    ctx.strokeStyle = '#2c2f38';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-28, -26);
    ctx.quadraticCurveTo(-44, -34 - bob, -46, -18);
    ctx.stroke();
    ctx.fillStyle = '#3a3e48';
    ctx.beginPath();
    ctx.ellipse(-2, -22 + bob * 0.3, 32, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#434753';
    ctx.beginPath();
    ctx.ellipse(26, -30 + bob * 0.3, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, -40);
    ctx.lineTo(22, -52);
    ctx.lineTo(28, -40);
    ctx.closePath();
    ctx.moveTo(30, -40);
    ctx.lineTo(34, -52);
    ctx.lineTo(38, -40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c2f38';
    ctx.beginPath();
    ctx.moveTo(38, -30);
    ctx.lineTo(48, -26);
    ctx.lineTo(38, -24);
    ctx.closePath();
    ctx.fill();
    // Glowing eyes — the thing you see first in the dark.
    ctx.fillStyle = b.starving ? '#ff5a3c' : '#ffb43d';
    ctx.beginPath();
    ctx.arc(30, -33, 2.6, 0, Math.PI * 2);
    ctx.arc(24, -33, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2c2f38';
    ctx.lineWidth = 5;
    const legSwing = Math.sin(b.runPhase) * 7;
    ctx.beginPath();
    ctx.moveTo(-18, -12);
    ctx.lineTo(-18 + legSwing, 0);
    ctx.moveTo(-6, -12);
    ctx.lineTo(-6 - legSwing, 0);
    ctx.moveTo(8, -12);
    ctx.lineTo(8 + legSwing, 0);
    ctx.moveTo(20, -12);
    ctx.lineTo(20 - legSwing, 0);
    ctx.stroke();
    ctx.restore();
  }

  function paintBoar(b, camX) {
    const sx = b.x - camX;
    const gy = b.y;
    const bob = Math.sin(b.runPhase) * 2;
    const alpha = b.dead ? Math.max(0, b.deathLeft || 0) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, gy);
    ctx.scale(b.facing, 1);
    ctx.fillStyle = '#6e4a2f';
    ctx.beginPath();
    ctx.ellipse(0, -20 + bob * 0.3, 30, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d5636';
    ctx.beginPath();
    ctx.ellipse(28, -24 + bob * 0.3, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Snout and tusks.
    ctx.fillStyle = '#8a6242';
    ctx.beginPath();
    ctx.ellipse(39, -22, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3e6c8';
    ctx.beginPath();
    ctx.moveTo(36, -18);
    ctx.lineTo(42, -12);
    ctx.lineTo(44, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2418';
    ctx.beginPath();
    ctx.moveTo(18, -34);
    ctx.lineTo(20, -44);
    ctx.lineTo(26, -34);
    ctx.closePath();
    ctx.fill();
    // Bristle ridge.
    ctx.strokeStyle = '#3a2418';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -34);
    ctx.quadraticCurveTo(0, -44, 22, -34);
    ctx.stroke();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.arc(30, -27, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a3420';
    ctx.lineWidth = 5;
    const legSwing = Math.sin(b.runPhase) * 6;
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.lineTo(-18 + legSwing, 0);
    ctx.moveTo(-6, -10);
    ctx.lineTo(-6 - legSwing, 0);
    ctx.moveTo(8, -10);
    ctx.lineTo(8 + legSwing, 0);
    ctx.moveTo(20, -10);
    ctx.lineTo(20 - legSwing, 0);
    ctx.stroke();
    ctx.restore();
  }

  function paintHero(game, camX) {
    const p = game.hero;
    const sx = p.x - camX;
    const gy = p.y;
    const bob = p.moving ? Math.abs(Math.sin(p.stepPhase)) * 3 : 0;
    const blink = p.invulnLeft > 0 && Math.floor(game.time * 12) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    ctx.translate(sx, gy - bob);
    ctx.scale(p.facing, 1);
    // Legs.
    ctx.strokeStyle = '#3a2c1e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    const legSwing = p.moving ? Math.sin(p.stepPhase) * 10 : 0;
    ctx.beginPath();
    ctx.moveTo(-2, -26);
    ctx.lineTo(-2 + legSwing, 0);
    ctx.moveTo(2, -26);
    ctx.lineTo(2 - legSwing, 0);
    ctx.stroke();
    // Cloak.
    ctx.fillStyle = p.hurtFlash > 0 ? '#a33a2e' : '#4a5d7a';
    ctx.beginPath();
    ctx.moveTo(-14, -58);
    ctx.quadraticCurveTo(-18, -30, -13, -24);
    ctx.lineTo(13, -24);
    ctx.quadraticCurveTo(18, -30, 14, -58);
    ctx.closePath();
    ctx.fill();
    // Belt and satchel.
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(-13, -34, 26, 4);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-16, -30, 9, 11);
    // Hooded head.
    ctx.fillStyle = '#3d4f66';
    ctx.beginPath();
    ctx.arc(0, -64, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3e6c8';
    ctx.beginPath();
    ctx.arc(4, -63, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1a16';
    ctx.beginPath();
    ctx.arc(6, -64, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Hatchet, raised while swinging.
    const swing = p.swinging ? Math.sin((1 - p.swingLeft / TUNE.hero.swingSeconds) * Math.PI) : 0;
    const armAngle = -0.6 - swing * 1.6;
    ctx.save();
    ctx.translate(10, -46);
    ctx.rotate(armAngle);
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(20, -4);
    ctx.stroke();
    ctx.fillStyle = '#b8bcc2';
    ctx.beginPath();
    ctx.moveTo(18, -10);
    ctx.lineTo(30, -6);
    ctx.lineTo(18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Torch flame in the off hand.
    if (p.torch) {
      const flick = Math.sin(game.time * 11) * 2;
      const glow = ctx.createRadialGradient(-14, -52, 4, -14, -52, 70);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.45)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-84, -122, 140, 140);
      ctx.strokeStyle = '#5a4128';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-12, -46);
      ctx.lineTo(-16, -58);
      ctx.stroke();
      ctx.fillStyle = '#ff7a2a';
      ctx.beginPath();
      ctx.moveTo(-20, -58);
      ctx.quadraticCurveTo(-22, -72 - flick, -16 + flick, -78 - flick * 2);
      ctx.quadraticCurveTo(-10, -70, -12, -58);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Channelling progress ring above the hero.
    if (p.channelNode && p.channelLeft > 0) {
      const frac = p.channelLeft / TUNE.hero.channelSeconds;
      ctx.strokeStyle = 'rgba(243, 230, 200, 0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, gy - 92, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.gold;
      ctx.beginPath();
      ctx.arc(sx, gy - 92, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
  }

  function paintDrift(game, camX) {
    const vale = game.vale;
    // Rain streaks.
    if (vale.weather === 'rain') {
      ctx.strokeStyle = 'rgba(180, 200, 220, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 90; i += 1) {
        const rx = ((i * 137 + game.time * 420) % (VIEW_W + 40)) - 20;
        const ry = ((i * 251 + game.time * 620) % (VIEW_H + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 16);
      }
      ctx.stroke();
    }
    // Fireflies at night, drifting over the grass.
    if (vale.darkness() > 0.4) {
      for (let i = 0; i < 22; i += 1) {
        const wx = (i * 173 + 90) % WORLD_W;
        const sx = wx - camX;
        if (sx < 0 || sx > VIEW_W) continue;
        const gy = vale.groundAt(wx) - 30 - ((i * 61) % 90);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(game.time * 1.4 + i));
        const fx = sx + Math.sin(game.time * 0.7 + i * 2) * 12;
        ctx.fillStyle = `rgba(190, 255, 140, ${0.75 * tw})`;
        ctx.beginPath();
        ctx.arc(fx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Embers rising from every lit campfire.
    for (const s of game.builder.camp) {
      if (s.kind !== 'fire' || !s.lit) continue;
      const sx = s.x - camX;
      for (let i = 0; i < 8; i += 1) {
        const t = ((game.time * 0.5 + i / 8) % 1);
        const ex = sx + Math.sin(i * 7 + game.time) * 8;
        const ey = s.y - 20 - t * 70;
        ctx.fillStyle = `rgba(255, ${140 + Math.floor(t * 80)}, 40, ${0.8 * (1 - t)})`;
        ctx.fillRect(ex, ey, 2.5, 2.5);
      }
    }
    // Floating pickup / score text, outlined so it reads on any sky.
    for (const f of game.floaters) {
      const sx = f.x - camX;
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.font = `bold 20px ${FONTS.serif}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(20, 16, 10, 0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, sx, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx, f.y);
      ctx.globalAlpha = 1;
    }
  }

  function paintNightVeil(game, camX) {
    const dark = game.vale.darkness();
    if (dark <= 0) return;
    ctx.fillStyle = `rgba(6, 10, 26, ${dark * 0.52})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Warm light pools: campfires and the torch push the dark back.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of game.builder.camp) {
      if (s.kind !== 'fire' || !s.lit) continue;
      const sx = s.x - camX;
      const flick = 1 + Math.sin(s.flicker) * 0.06;
      const glow = ctx.createRadialGradient(sx, s.y - 20, 10, sx, s.y - 20, 250 * flick);
      glow.addColorStop(0, 'rgba(255, 150, 50, 0.28)');
      glow.addColorStop(1, 'rgba(255, 150, 50, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 260, s.y - 280, 520, 520);
    }
    if (game.hero.torch) {
      const sx = game.hero.x - camX;
      const glow = ctx.createRadialGradient(sx, game.hero.y - 50, 10, sx, game.hero.y - 50, 190);
      glow.addColorStop(0, 'rgba(255, 170, 70, 0.26)');
      glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 200, game.hero.y - 250, 400, 400);
    }
    ctx.restore();
  }

  function paint(screen, game, best) {
    resize();
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const shake = game.hero.hurtFlash > 0 ? (Math.random() - 0.5) * 5 : 0;
    const camX = clamp(game.hero.x - VIEW_W / 2, 0, WORLD_W - VIEW_W) + shake;
    game.cameraX = camX;

    paintSky(game, camX);
    paintRidges(camX);
    paintGround(game, camX);
    for (const node of game.vale.nodes) paintNode(game, node, camX);
    for (const s of game.builder.camp) paintStructure(game, s, camX);
    for (const b of game.beasts.list) {
      if (b.kind === 'wolf') paintWolf(b, camX);
      else paintBoar(b, camX);
    }
    paintHero(game, camX);
    paintDrift(game, camX);
    paintNightVeil(game, camX);

    drawOverlay(ctx, label, game, screen, best);
  }

  return { paint };
}
