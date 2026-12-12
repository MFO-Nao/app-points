import { useEffect, type RefObject } from "react";

/**
 * Keeps a bottom sheet above the iPhone's keyboard. iOS draws the keyboard over the page without
 * resizing it: only the visual viewport says what is still visible.
 */
export function useAboveKeyboard(sheet: RefObject<HTMLElement | null>, open: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = sheet.current;
    if (!open || !viewport || !element) return;

    function lift() {
      if (!viewport || !element) return;
      // Zooming in with two fingers also shrinks it, without any keyboard.
      const isZoomed = viewport.scale > 1.01;
      const lifted = parseFloat(element.style.marginBottom) || 0;
      const bottom = element.offsetTop + element.offsetHeight + lifted;
      const hidden = isZoomed ? 0 : Math.max(0, bottom - (viewport.offsetTop + viewport.height));
      element.style.marginBottom = hidden > 0 ? `${hidden}px` : "";
      element.style.maxHeight = hidden > 0 ? `${viewport.height}px` : "";
    }

    viewport.addEventListener("resize", lift);
    viewport.addEventListener("scroll", lift);
    return () => {
      viewport.removeEventListener("resize", lift);
      viewport.removeEventListener("scroll", lift);
      element.style.marginBottom = "";
      element.style.maxHeight = "";
    };
  }, [sheet, open]);
}
