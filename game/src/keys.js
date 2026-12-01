// Emberfall — keyboard and mouse.
// Single purpose: turn raw browser input into the game's verbs (move, gather,
// swing, craft, sleep, pause, mute) and remember the mouse in world space.

import { TUNE } from './tuning.js';

export const KEY_CONFIRM = 1;
export const KEY_GATHER = 2;
export const KEY_SWING = 4;
export const KEY_PAUSE = 8;
export const KEY_MUTE = 16;
export const KEY_PANEL = 32;
export const KEY_SLEEP = 64;
export const KEY_JOURNAL = 128;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.pressed = new Set();
    this.actionBits = 0;
    /** Craft keys 1-4 pressed since the last read. */
    this.craftKeys = [];
    /** Mouse position in canvas (logical) coordinates. */
    this.pointer = { x: 0, y: 0, inside: false };
    this.wasClicked = false;
    this._onPress = (event) => {
      if (event.repeat) return;
      this.pressed.add(event.code);
      if (event.code === 'Enter' || event.code === 'Space') this.actionBits |= KEY_CONFIRM;
      if (event.code === 'KeyE') this.actionBits |= KEY_GATHER;
      if (event.code === 'KeyJ') this.actionBits |= KEY_SWING;
      if (event.code === 'KeyP' || event.code === 'Escape') this.actionBits |= KEY_PAUSE;
      if (event.code === 'KeyM') this.actionBits |= KEY_MUTE;
      if (event.code === 'KeyC') this.actionBits |= KEY_PANEL;
      if (event.code === 'KeyZ') this.actionBits |= KEY_SLEEP;
      if (event.code === 'Tab') this.actionBits |= KEY_JOURNAL;
      if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3' || event.code === 'Digit4') {
        this.craftKeys.push(Number(event.code.slice(-1)));
      }
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'Space' || event.code === 'Tab') {
        event.preventDefault();
      }
    };
    this._onRelease = (event) => this.pressed.delete(event.code);
    this._onMove = (event) => {
      const frame = this.canvas.getBoundingClientRect();
      const scaleW = TUNE.view.width / Math.max(1, frame.width);
      const scaleH = TUNE.view.height / Math.max(1, frame.height);
      this.pointer.x = (event.clientX - frame.left) * scaleW;
      this.pointer.y = (event.clientY - frame.top) * scaleH;
      this.pointer.inside = true;
    };
    this._onClick = (event) => {
      this._onMove(event);
      this.wasClicked = true;
      this.actionBits |= KEY_SWING;
    };
    this._onBlur = () => this.pressed.clear();
    // A right-click menu would break a swing mid-fight; the game has no use for it.
    this._onContext = (event) => event.preventDefault();
    canvas.addEventListener('contextmenu', this._onContext);
    window.addEventListener('keydown', this._onPress);
    window.addEventListener('keyup', this._onRelease);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMove);
    canvas.addEventListener('mousedown', this._onClick);
  }

  /** -1 left, 0 still, 1 right, from A/D or the arrow keys. */
  moveDirection() {
    const heldLeft = this.pressed.has('KeyA') || this.pressed.has('ArrowLeft');
    const heldRight = this.pressed.has('KeyD') || this.pressed.has('ArrowRight');
    return (heldRight ? 1 : 0) - (heldLeft ? 1 : 0);
  }

  isSprinting() {
    return this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight');
  }

  /** Gather held down (E) — harvesting and feeding the fire are channels, not taps. */
  isGatherHeld() {
    return this.pressed.has('KeyE');
  }

  readActions() {
    const bits = this.actionBits;
    this.actionBits = 0;
    return bits;
  }

  readCraft() {
    const pressedKeys = this.craftKeys;
    this.craftKeys = [];
    return pressedKeys;
  }

  readClick() {
    const hit = this.wasClicked;
    this.wasClicked = false;
    return hit;
  }
}
