import { useEffect, type RefObject } from "react";

/**
 * Keeps a bottom sheet above the iPhone's keyboard. iOS draws the keyboard over the page without
 * resizing it: only the visual viewport says what is still visible. When the sheet is taller than
 * that, it gets `data-compact`, for its content to take less room.
 */
export function useAboveKeyboard(sheet: RefObject<HTMLElement | null>, open: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const element = sheet.current;
    if (!open || !viewport || !element) return;

    function reset() {
      if (!element) return;
      element.style.marginBottom = "";
      element.style.maxHeight = "";
      delete element.dataset.compact;
    }

    function lift() {
      if (!viewport || !element) return;
      reset();
      // Zooming in with two fingers also shrinks the visual viewport, without any keyboard.
      if (viewport.scale > 1.01) return;
      const bottom = element.offsetTop + element.offsetHeight;
      const hidden = bottom - (viewport.offsetTop + viewport.height);
      if (hidden <= 0) return;
      element.style.marginBottom = `${hidden}px`;
      element.style.maxHeight = `${viewport.height}px`;
      if (element.scrollHeight > element.clientHeight) element.dataset.compact = "";
    }

    viewport.addEventListener("resize", lift);
    viewport.addEventListener("scroll", lift);
    // Messages under the fields make the sheet taller while the keyboard is open.
    const content = new ResizeObserver(lift);
    if (element.firstElementChild) content.observe(element.firstElementChild);
    return () => {
      viewport.removeEventListener("resize", lift);
      viewport.removeEventListener("scroll", lift);
      content.disconnect();
      reset();
    };
  }, [sheet, open]);
}
