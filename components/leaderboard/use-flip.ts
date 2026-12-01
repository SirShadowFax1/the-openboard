"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * FLIP animation for children marked `data-flip-id`: whenever `order` changes, every child
 * that moved slides from its old position to its new one. The container must be positioned
 * (relative) so offsets are measured against it. Does nothing under prefers-reduced-motion.
 */
export function useFlip(container: RefObject<HTMLElement | null>, order: string) {
  const previous = useRef(new Map<string, { x: number; y: number }>());

  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, { x: number; y: number }>();
    const moved: Array<[HTMLElement, number, number]> = [];

    for (const el of root.querySelectorAll<HTMLElement>("[data-flip-id]")) {
      const id = el.dataset.flipId;
      if (!id) continue;
      const pos = { x: el.offsetLeft, y: el.offsetTop };
      next.set(id, pos);
      const before = previous.current.get(id);
      if (!reduce && before && (before.x !== pos.x || before.y !== pos.y)) {
        moved.push([el, before.x - pos.x, before.y - pos.y]);
      }
    }
    previous.current = next;
    if (moved.length === 0) return;

    for (const [el, dx, dy] of moved) {
      el.style.transition = "none";
      el.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    void root.offsetHeight; // commit the starting positions before animating
    for (const [el] of moved) {
      el.style.transition = "transform 520ms cubic-bezier(0.16, 1, 0.3, 1)";
      el.style.transform = "";
    }
  }, [container, order]);
}
