"use client";

import { useEffect, useLayoutEffect, useState } from "react";

/** How much shorter the visible screen must get, while a text box has focus, to count as a keyboard. */
const KEYBOARD_MIN_PX = 150;

/** The tallest visible height seen at the current width: how much shows with no keyboard. */
let fullHeight = 0;

/**
 * True while the phone's on-screen keyboard is open over the answer box, so the dive screen can
 * fold away everything but the question and the box.
 *
 * The keyboard is detected by what it does: the visible part of the page (the visual viewport)
 * becomes much shorter than it was a moment before, while a text box has focus. Comparing with
 * the tallest height seen at this width (not with a fixed number) matters on small phones: an
 * iPhone SE with Safari's bars shows only about 550 px, and a fixed "shorter than 560 px" rule
 * took that for an open keyboard, hiding the menu, the header and the Arabic question even with
 * no keyboard on screen.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    // Tallest visible height seen at the current width; reset when the width changes (rotation).
    let width = window.innerWidth;
    let tallest = 0;
    // Going compact happens at once; leaving it waits a moment, so a tap on a button lands on
    // the button before the screen rearranges under the finger (and a brief resize while typing
    // does not make the layout flicker).
    let later = 0;
    const update = () => {
      const active = document.activeElement;
      const typing = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
      const visible = vv ? vv.height : window.innerHeight;
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      // iOS keeps window.innerHeight when the keyboard opens and shrinks only the visual viewport;
      // Android (resizes-content) shrinks both, so the remembered height is what the keyboard is measured against.
      tallest = Math.max(tallest, window.innerHeight, visible);
      fullHeight = tallest;
      window.clearTimeout(later);
      if (typing && visible < tallest - KEYBOARD_MIN_PX) setOpen(true);
      else later = window.setTimeout(() => setOpen(false), 350);
    };
    update();
    vv?.addEventListener("resize", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      window.clearTimeout(later);
      vv?.removeEventListener("resize", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, []);
  return open;
}

/** Room kept between the answer buttons and the keyboard. */
const KEYBOARD_GAP_PX = 8;

/**
 * Where the page should be scrolled to with the keyboard open: the top of `top` at the top of the
 * visible part of the screen, unless that would leave the bottom of `bottom` under the keyboard;
 * then as little lower as keeps it in view. Pure, for tests: all numbers in page coordinates.
 */
export function settledScroll(topY: number, bottomY: number, visibleHeight: number): number {
  const keepBottom = bottomY + KEYBOARD_GAP_PX - visibleHeight;
  return Math.max(0, topY, keepBottom);
}

/**
 * Keeps the folded-up dive screen in view while the keyboard is open.
 *
 * iOS Safari does not shrink the page for its keyboard: it scrolls the page to bring the answer box
 * above it, measured for the layout as it was when the box got focus. The dive then folds up (the
 * header and the band of sea go), and the scroll it was given is now too far: the question and the
 * top of the card sit above the screen, and open sea fills the gap down to the keyboard (seen on an
 * iPhone SE, 19 December 2026). So, each time the screen folds up and for a moment after (Safari's
 * own scroll comes while the keyboard slides in), the page is put back with the top of the dive at
 * the top of what can be seen, or, if the dive is too tall for that, the answer buttons just above
 * the keyboard.
 */
export function useSettleWhileKeyboardOpen(open: boolean): void {
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const settle = () => {
      const dive = document.querySelector<HTMLElement>(".dive");
      const actions = document.querySelector<HTMLElement>(".answer-actions") ?? document.querySelector<HTMLElement>(".answer-input");
      if (!dive || !actions) return;
      // Page coordinates of what can be seen (the visual viewport) and of the two edges.
      const seenTop = vv ? vv.pageTop : window.scrollY;
      const seenHeight = vv ? vv.height : window.innerHeight;
      const topY = dive.getBoundingClientRect().top + window.scrollY;
      const bottomY = actions.getBoundingClientRect().bottom + window.scrollY;
      const target = settledScroll(topY, bottomY, seenHeight);
      if (Math.abs(seenTop - target) < 2) return;
      // window.scrollTo moves the page; on iOS what can be seen may sit lower in it (vv.offsetTop).
      window.scrollTo({ top: target - (vv ? vv.offsetTop : 0), behavior: "auto" });
    };
    const frame = window.requestAnimationFrame(settle);
    const timers = [120, 360, 700, 1100].map((ms) => window.setTimeout(settle, ms));
    // While the keyboard is open, a change of the visible part (Safari's bars, the suggestions row)
    // settles it again, a moment later.
    let soon = 0;
    const later = () => {
      window.clearTimeout(soon);
      soon = window.setTimeout(settle, 150);
    };
    vv?.addEventListener("resize", later);
    return () => {
      window.cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(soon);
      vv?.removeEventListener("resize", later);
    };
  }, [open]);
}

/** Room kept above the verdict or the question when the page is scrolled for the buttons below it. */
const TOP_GAP_PX = 8;

/**
 * Where to scroll so that the bottom of the buttons shows, but never so far that `topY` (what has
 * to be read first) goes off the top. Pure, for tests: all numbers in page coordinates.
 */
export function buttonsScroll(topY: number, bottomY: number, visibleHeight: number): number {
  return Math.max(0, Math.min(settledScroll(0, bottomY, visibleHeight), topY - TOP_GAP_PX));
}

/**
 * On phones, puts the page in its place once for each question and once for each answer, in the
 * same frame as they appear, so nothing slides about while the player reads. A question starts from
 * the top of the page; an answer leaves the page alone if its button is already in view. Either way
 * the page is lowered only as far as the buttons need.
 *
 * The answer usually shows while the keyboard is still sliding away, so it is measured against the
 * whole screen, and checked once more when the keyboard has gone (Safari may have brought its bars
 * back over the button), unless the player has touched the screen by then.
 */
export function useSettleOnCard(card: string, step: "question" | "answer" | null): void {
  useLayoutEffect(() => {
    if (!step || !window.matchMedia("(max-width: 1099px)").matches) return;
    const vv = window.visualViewport;
    const settle = (first: boolean) => {
      const top = document.querySelector<HTMLElement>(step === "answer" ? ".reveal" : ".qcard");
      const buttons = document.querySelector<HTMLElement>(step === "answer" ? ".reveal-next" : ".answer-actions");
      if (!top || !buttons) return;
      const seen = vv ? vv.height : window.innerHeight;
      const keyboardUp = seen < fullHeight - KEYBOARD_MIN_PX;
      const height = keyboardUp ? fullHeight : seen;
      const topBox = top.getBoundingClientRect();
      const bottom = buttons.getBoundingClientRect().bottom;
      // (With the keyboard up, the page was scrolled for the folded screen: that place means nothing now.)
      const start = first && (step === "question" || keyboardUp);
      if (!start && topBox.top >= 0 && bottom <= height) return;
      window.scrollTo({ top: buttonsScroll(topBox.top + window.scrollY, bottom + window.scrollY, height), behavior: "auto" });
    };
    settle(true);
    const again = window.setTimeout(() => settle(false), 500);
    const leave = () => window.clearTimeout(again);
    window.addEventListener("touchstart", leave, { passive: true });
    window.addEventListener("wheel", leave, { passive: true });
    return () => {
      leave();
      window.removeEventListener("touchstart", leave);
      window.removeEventListener("wheel", leave);
    };
  }, [card, step]);
}
