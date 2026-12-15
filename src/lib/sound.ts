// Small 8-bit sound effects made with the Web Audio API: square and triangle waves, no
// audio files. The audio context is created on the first sound, which always follows a
// tap or key press, so browsers allow it.

import { gradeIndex, type GradeId } from "./grades";

type Wave = OscillatorType;

let context: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (!on) void context?.suspend().catch(() => {});
}

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (!enabled || typeof window === "undefined") return null;
  try {
    if (!context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.07;
      master.connect(context.destination);
    }
    if (context.state === "suspended") void context.resume().catch(() => {});
    return { ctx: context, out: master! };
  } catch {
    return null;
  }
}

/** One note: frequency (or a slide from one frequency to another), start offset and length in seconds. */
function note(freq: number | [number, number], start: number, length: number, wave: Wave = "square", volume = 1): void {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  const [from, to] = Array.isArray(freq) ? freq : [freq, freq];
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + length);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
  gain.gain.setValueAtTime(volume, t0 + Math.max(0.01, length - 0.03));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(gain).connect(out);
  osc.start(t0);
  osc.stop(t0 + length + 0.02);
}

const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, A4 = 440;

export const sounds = {
  /** Creates or wakes the audio context; call from a tap or key press so later sounds may play. */
  prime() {
    audio();
  },
  /** A dive begins. */
  start() {
    [C5, E5, G5, C6].forEach((f, i) => note(f, i * 0.07, 0.09));
  },
  /** The answer box opens. */
  go() {
    note(G5, 0, 0.06);
    note(C6, 0.07, 0.1);
  },
  /** The last seconds of the answer window. */
  tick() {
    note(1320, 0, 0.03, "square", 0.5);
  },
  /** A correct answer sinks: rarer grades sink lower and longer. */
  accept(grade: GradeId) {
    const rank = gradeIndex(grade) * 1.25; // 0 (Layman) … 6.25 (Shaykh al-Islam)
    const length = 0.22 + rank * 0.07;
    note([C6, 880 / (1 + rank * 0.55)], 0, length, "triangle");
    note([E5 * 1.5, 440 / (1 + rank * 0.55)], 0.03, length, "square", 0.35);
    if (rank === 5) [C6, E5 * 2, G5 * 2].forEach((f, i) => note(f, length + i * 0.06, 0.08, "square", 0.6));
  },
  /** Not on the list. */
  reject() {
    note(110, 0, 0.12, "sawtooth", 0.6);
    note(98, 0.13, 0.18, "sawtooth", 0.6);
  },
  /** Out of time. */
  timeout() {
    note([A4, 110], 0, 0.45, "triangle");
  },
  /** The dive is complete. */
  finish() {
    [G5, C6, E5 * 2, G5 * 2].forEach((f, i) => note(f, i * 0.09, 0.12));
    note(C6 * 2, 0.4, 0.3, "triangle");
  },
  /** A button press in menus. */
  click() {
    note(990, 0, 0.025, "square", 0.4);
  },
};
