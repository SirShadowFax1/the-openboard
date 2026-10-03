"use client";

import { useEffect, type ReactNode } from "react";

type RoyalModalProps = {
  labelledBy: string;
  onClose?: () => void;
  children: ReactNode;
};

/** Parchment dialog over a dimmed backdrop. Escape and backdrop clicks call onClose. */
export default function RoyalModal({ labelledBy, onClose, children }: RoyalModalProps) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="parchment animate-royal-in relative w-full max-w-lg rounded-md border-2 border-gold/70 px-6 py-7 text-center sm:px-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-1.5 rounded-sm border border-walnut/30" />
        {children}
      </div>
    </div>
  );
}
