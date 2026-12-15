"use client";

import { useEffect, useState } from "react";

/**
 * True while an on-screen keyboard is likely to be covering the lower part of the screen:
 * a text field has focus and the visible area (the visual viewport) is short. The dive screen
 * then switches to a compact layout so the question, the answer box and its buttons all
 * stay above the keyboard.
 */
export function useKeyboardOpen(threshold = 560): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => {
      const active = document.activeElement;
      const typing = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
      const height = vv ? vv.height : window.innerHeight;
      setOpen(typing && height < threshold);
    };
    update();
    vv?.addEventListener("resize", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      vv?.removeEventListener("resize", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, [threshold]);
  return open;
}
