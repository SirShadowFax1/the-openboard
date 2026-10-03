@AGENTS.md

# The OpenBoard

A medieval-themed chess club web application. Players have accounts, play games online, track an Elo rating, and earn medieval court titles based on that rating.

## Tech Stack

- **Framework:** Next.js (14+) with the **App Router** (`app/` directory). Do not use the Pages Router.
- **Language:** TypeScript (strict mode). Avoid `any`.
- **Styling:** Tailwind CSS. Prefer utility classes over custom CSS files.
- **Icons:** `lucide-react`.
- **Chess logic:** `chess.js`. It is the single source of truth for move legality, game state, FEN/PGN, check/mate/draw detection.
- **Board UI:** `react-chessboard` (client component; requires `"use client"`).
- **Backend:** Supabase (BaaS)
  - **Supabase Auth** for player accounts and sessions.
  - **Supabase Postgres** for profiles, games, and rating history.
  - **Supabase Realtime** for live game moves, presence, and lobby updates.

### Installed versions (check these before relying on older docs)

- `next` 16.x + React 19: read `node_modules/next/dist/docs/` for current APIs (see AGENTS.md).
- `tailwindcss` 4.x: configured CSS-first via `@import "tailwindcss"` / `@theme` in `app/globals.css`; there is **no** `tailwind.config.js`.
- `react-chessboard` 5.x: props are passed through a single `options` object (`<Chessboard options={{ position, onPieceDrop, ... }} />`), not the v4 top-level props.
- `chess.js` 1.x: `move()` **throws** on illegal moves; wrap it in try/catch.
- `lucide-react` 1.x.

## Architectural Rules

- **Zero custom server.** The backend is Supabase BaaS only.
  - Do **NOT** write custom Node/Express servers or WebSocket servers (`ws`, `socket.io`, etc.).
  - Real-time gameplay goes through **Supabase Realtime** (Postgres changes, broadcast, presence).
  - Server-side logic that must be trusted (e.g. rating updates, move validation for ranked games) belongs in **Postgres functions/triggers (RPC)** or **Supabase Edge Functions**, protected by **Row Level Security (RLS)**.
  - Next.js Route Handlers / Server Actions may be used as thin glue (e.g. auth callbacks), not as a standalone game server.
- Enable RLS on every table. Never expose the Supabase `service_role` key to the client.
- Keep rating and title logic in pure, framework-agnostic TypeScript functions (e.g. `lib/rating.ts`, `lib/titles.ts`) so they're easy to unit-test and mirror in SQL if needed.

## Rating Rules (Elo)

- **Starting rating:** 800 for every new player.
- **Floor:** 100. A rating can never drop below 100 (clamp after every update). There is no ceiling.
- **K-factor:**
  - `K = 40` while the player has played **fewer than 10** rated games.
  - `K = 32` once the player has played **10 or more** rated games.
  - The K-factor is chosen per player, based on that player's game count *before* the game being rated.
- **Formula:**
  - Expected score: `E_A = 1 / (1 + 10 ^ ((R_B - R_A) / 400))`
  - Actual score `S_A`: win = 1, draw = 0.5, loss = 0
  - New rating: `R_A' = max(100, round(R_A + K_A * (S_A - E_A)))`
- Each player's update is computed independently using their own K, so updates may not be zero-sum (especially with the floor or differing K-factors).

## Court Titles

Titles are derived from the player's **current** rating and are not stored as independent state.

| Rating range | Title          |
|--------------|----------------|
| 100 – 399    | Peasant        |
| 400 – 599    | Townsguard     |
| 600 – 799    | Page           |
| 800 – 999    | Squire         |
| 1000 – 1299  | Knight         |
| 1300 – 1599  | Baron          |
| 1600 – 1899  | Duke           |
| 1900+        | Grand Monarch  |

New players (800) start as **Squire**.

## Conventions

- Default to React Server Components; add `"use client"` only where interactivity is needed (board, realtime subscriptions, forms).
- Use the `@/*` import alias for project-root imports.
- Keep the medieval theme consistent in UI copy and styling, but keep code identifiers plain English (e.g. `rating`, `title`, not `honour`).

## Commands

- `npm run dev`: start the dev server
- `npm run build`: production build (must pass cleanly before considering work done)
- `npm run lint`: ESLint
