"use client";

import dynamic from "next/dynamic";

/** Keeps three.js out of the initial bundle: it loads only where the 3D board is shown. */
const Board3D = dynamic(() => import("../Board3D"), {
  ssr: false,
  loading: () => (
    <div
      className="shimmer aspect-square w-full rounded-[10px] bg-raised"
      role="status"
      aria-label="Loading the 3D board"
    />
  ),
});

export default Board3D;
