// Emberfall — keyboard and mouse.
// One job: turn raw browser input into the game's verbs (move, gather,
// swing, craft, sleep, pause, mute) and remember the mouse in world space.

import { TUNE } from './tuning.js';

export const ACT_CONFIRM = 1;
export const ACT_GATHER = 2;
export const ACT_SWING = 4;
export const ACT_PAUSE = 8;
export const ACT_MUTE = 16;
export const ACT_PANEL = 32;
export const ACT_SLEEP = 64;

export class Keys {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.queued = 0;
    /** Craft keys 1-4 pressed since the last read. */
    this.craftQueue = [];
    /** Mouse position in canvas (logical) coordinates. */
    this.mouse = { x: 0, y: 0, inside: false };
    this.clicked = false;
    this._press = (event) => {
      if (event.repeat) return;
      this.down.add(event.code);
      if (event.code === 'Enter' || event.code === 'Space') this.queued |= ACT_CONFIRM;
      if (event.code === 'KeyE') this.queued |= ACT_GATHER;
      if (event.code === 'KeyJ') this.queued |= ACT_SWING;
      if (event.code === 'KeyP' || event.code === 'Escape') this.queued |= ACT_PAUSE;
      if (event.code === 'KeyM') this.queued |= ACT_MUTE;
      if (event.code === 'KeyC') this.queued |= ACT_PANEL;
      if (event.code === 'KeyZ') this.queued |= ACT_SLEEP;
      if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3' || event.code === 'Digit4') {
        this.craftQueue.push(Number(event.code.slice(-1)));
      }
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'Space') {
        event.preventDefault();
      }
    };
    this._release = (event) => this.down.delete(event.code);
    this._move = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = TUNE.view.width / Math.max(1, rect.width);
      const scaleY = TUNE.view.height / Math.max(1, rect.height);
      this.mouse.x = (event.clientX - rect.left) * scaleX;
      this.mouse.y = (event.clientY - rect.top) * scaleY;
      this.mouse.inside = true;
    };
    this._click = (event) => {
      this._move(event);
      this.clicked = true;
      this.queued |= ACT_SWING;
    };
    this._blur = () => this.down.clear();
    // A right-click menu would break a swing mid-fight; the game has no use for it.
    this._context = (event) => event.preventDefault();
    canvas.addEventListener('contextmenu', this._context);
    window.addEventListener('keydown', this._press);
    window.addEventListener('keyup', this._release);
    window.addEventListener('blur', this._blur);
    canvas.addEventListener('mousemove', this._move);
    canvas.addEventListener('mousedown', this._click);
  }

  /** -1 left, 0 still, 1 right, from A/D or the arrow keys. */
  moveDir() {
    const left = this.down.has('KeyA') || this.down.has('ArrowLeft');
    const right = this.down.has('KeyD') || this.down.has('ArrowRight');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  sprinting() {
    return this.down.has('ShiftLeft') || this.down.has('ShiftRight');
  }

  /** Gather held down (E) — harvesting and feeding the fire are channels, not taps. */
  gatherHeld() {
    return this.down.has('KeyE');
  }

  takeActions() {
    const actions = this.queued;
    this.queued = 0;
    return actions;
  }

  takeCraft() {
    const keys = this.craftQueue;
    this.craftQueue = [];
    return keys;
  }

  takeClick() {
    const clicked = this.clicked;
    this.clicked = false;
    return clicked;
  }
}
