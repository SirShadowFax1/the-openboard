"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/ui";

type DialogProps = {
  labelledBy: string;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
};

/** A quiet modal: dimmed room behind, one panel in front. Escape or a click outside closes it. */
export default function Dialog({ labelledBy, onClose, children, className }: DialogProps) {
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
      className="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-[#060504]/75 p-5 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cx(
          "w-full max-w-[28rem] animate-rise rounded-md border border-rule-strong bg-panel px-7 py-9 shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)] outline-none sm:px-10",
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
