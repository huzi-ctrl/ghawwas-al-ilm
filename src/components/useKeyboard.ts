"use client";

import { useEffect, useState } from "react";

/** How much shorter the visible screen must get, while a text box has focus, to count as a keyboard. */
const KEYBOARD_MIN_PX = 150;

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
