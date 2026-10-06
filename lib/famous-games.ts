/** Anderssen v Kieseritzky, London 1851: "The Immortal Game". Verified to end 23. Be7#. */
export const IMMORTAL_GAME = {
  white: "Anderssen",
  black: "Kieseritzky",
  place: "London",
  year: 1851,
  pgn:
    "1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 " +
    "10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 " +
    "18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#",
};

/** Openings for the marquee: name and main line. */
export const OPENINGS: Array<[name: string, line: string]> = [
  ["Ruy Lopez", "1.e4 e5 2.Nf3 Nc6 3.Bb5"],
  ["Queen's Gambit", "1.d4 d5 2.c4"],
  ["Sicilian Defence", "1.e4 c5"],
  ["King's Indian", "1.d4 Nf6 2.c4 g6"],
  ["Italian Game", "1.e4 e5 2.Nf3 Nc6 3.Bc4"],
  ["French Defence", "1.e4 e6"],
  ["Caro-Kann", "1.e4 c6"],
  ["English Opening", "1.c4"],
  ["King's Gambit", "1.e4 e5 2.f4"],
  ["London System", "1.d4 d5 2.Bf4"],
];
