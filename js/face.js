// The face over time: natural blinking, eyes shut at rest, and small changes of expression that follow
// the breath. Only decides how much of each expression shape to show (0..1); figure.js applies them.
import { clamp } from './math.js';

// steps in which she practises with closed eyes
export const EYES_CLOSED = ['savasana', 'prayer', 'al_diaphragmaticBreathing'];

const CLOSE = .1, SHUT = .09, OPEN = .2;           // one blink, seconds

export class Face {
  constructor() {
    this.w = { blink: 0, smile: .2, frown: 0 };
    this.shut = 0; this.last = null; this.start = -9; this.next = 1.6; this.mood = 0; this.moodNext = 0;
  }
  // t: seconds; rest: eyes closed; breath: 0 (empty) .. 1 (full); hold: holding the breath
  update(t, { rest = false, breath = 0, hold = false, effort = 0, lid: half = 0 } = {}) {
    const dt = this.last == null ? 9 : t - this.last; this.last = t;
    const ease = (from, to, rate) => (dt > 1 || dt < 0 ? to : from + (to - from) * (1 - Math.exp(-dt * rate)));
    this.shut = ease(this.shut, rest ? 1 : 0, rest ? 2.6 : 4);
    if (t >= this.next || this.next - t > 12) {
      this.start = t;
      this.next = t + (Math.random() < .12 ? .42 : 2 + Math.random() * 2.8);      // now and then a double blink
    }
    const u = t - this.start;
    const blink = u < 0 || rest ? 0 : u < CLOSE ? u / CLOSE : u < CLOSE + SHUT ? 1 : u < CLOSE + SHUT + OPEN ? 1 - (u - CLOSE - SHUT) / OPEN : 0;
    if (t >= this.moodNext || this.moodNext - t > 20) { this.mood = Math.random(); this.moodNext = t + 6 + Math.random() * 8; }
    const soft = hold ? .17 : .07 * (1 - breath);      // the gaze softens on the way out and in the hold
    const lid = Math.max(blink, soft, half);
    const squint = Math.max(lid, rest ? 0 : .3 * effort);
    this.w.blink = squint + (1 - squint) * clamp(this.shut, 0, 1);
    this.w.smile = ease(this.w.smile, rest ? .3 : clamp(.15 + .45 * breath + .65 * this.mood, 0, 1) * (1 - effort), 1.6);
    this.w.frown = ease(this.w.frown, rest ? 0 : .85 * effort, 2.2);
    this.w.wink = !rest && this.mood > .86 && t % 9 < .45 ? Math.sin(Math.PI * (t % 9) / .45) : 0;
    return this.w;
  }
}
