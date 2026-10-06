"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/ui";

type DialogProps = {
  labelledBy: string;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
  /** A beam of light circles the panel (for results). */
  beam?: boolean;
};

/** A modal panel over a dimmed, blurred room. Escape or a click outside closes it. */
export default function Dialog({ labelledBy, onClose, children, className, beam = false }: DialogProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.focus();
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-black/65 p-5 backdrop-blur-[6px]"
      onClick={onClose}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cx(
          "w-full max-w-[28rem] animate-rise rounded-[22px] border border-line-strong bg-panel px-7 py-8 shadow-[0_50px_120px_-30px_rgb(0_0_0/0.95)] outline-none sm:px-9",
          beam && "border-beam",
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
