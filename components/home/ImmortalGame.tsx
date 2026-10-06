"use client";

import { useMemo } from "react";
import { Chess } from "chess.js";
import ChessBoardView from "@/components/chess/ChessBoardView";

/** Anderssen v Kieseritzky, London 1851. Replayed so the final move and the mate are highlighted. */
const IMMORTAL_GAME =
  "1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 " +
  "10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 " +
  "18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#";

export default function ImmortalGame() {
  const game = useMemo(() => {
    const g = new Chess();
    g.loadPgn(IMMORTAL_GAME);
    return g;
  }, []);

  return (
    <figure className="w-full max-w-[34rem] justify-self-center lg:justify-self-end">
      <ChessBoardView id="immortal-game" game={game} movableColor={null} />
      <figcaption className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-rule pt-4">
        <span className="font-serif text-xl italic text-bone">The Immortal Game</span>
        <span className="text-xs tracking-[0.04em] text-smoke">Anderssen v Kieseritzky · London, 1851 · 23. Be7#</span>
      </figcaption>
    </figure>
  );
}
