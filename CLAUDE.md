@AGENTS.md

# The OpenBoard

A competitive online chess platform. Players have accounts, play rated games online, track an Elo rating, and earn titles (named after a medieval court) based on that rating.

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
  - **Supabase Realtime** for live game moves, presence, matchmaking and invites.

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

## Supabase Setup

- **Env:** `.env.local` (gitignored) holds `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`; `.env.example` is the committed template.
- **Database:** `supabase/schema.sql` is the source of truth for tables, RLS, triggers and SQL helpers. Apply it in the Supabase SQL editor (it is re-runnable). Keep `elo_new_rating()` / `court_title()` in sync with `lib/rating.ts` / `lib/titles.ts`.
- **Realtime authorization:** a channel's join carries whatever token the Realtime client holds when `subscribe()` runs, and on a fresh page load that is still the anon key. Open every channel that depends on the player's identity (Postgres Changes on RLS-protected tables, private channels) with `openAuthorizedChannel()` from `lib/supabase/realtime.ts`, which awaits `supabase.realtime.setAuth()` first. Without it, RLS silently drops the rows (this once hid every incoming challenge).
- **Clients:** `lib/supabase/client.ts` (Client Components), `lib/supabase/server.ts` (Server Components / Actions / Route Handlers, one per request), `lib/supabase/proxy.ts` used by root `proxy.ts` (Next 16's renamed middleware) to refresh the session cookie.
- **Identity:** on the server use `getSession()` from `lib/profile.ts` (verifies the JWT via `auth.getClaims()`). Never trust `auth.getSession()` on the server.
- **Profiles:** created by the `on_auth_user_created` trigger from signup metadata `username`. Clients may only update `username`; rating and record columns are writable only by trusted server-side code.
- **Auth redirects:** email confirmation lands on `/auth/callback?next=...`; add `<site>/**` (e.g. `http://localhost:3000/**`) to Supabase Auth > URL Configuration > Redirect URLs for each environment. Post-login redirects go through `safeNext()` (`lib/safe-redirect.ts`).

## Online Games

- **The database referees.** `supabase/schema.sql` contains a PL/pgSQL chess engine in the internal `chess` schema (move generation, SAN, FEN, mate/draw rules; mirrors chess.js and is verified by perft). Every state change goes through a `security definer` RPC on `public.games`: `submit_move`, `resign_game`, `offer_draw`, `respond_draw`, `claim_timeout`, `abort_game`. Clients have no direct write access to `games` or to rating columns.
- **Games start from the queue or a challenge, never from a link.** `chess.start_game` (internal) seats both players and starts the game at once; only `join_queue` and an accepted challenge call it. `games.source` records which (`queue` | `challenge`). There is no local/hotseat mode and no shareable open-seat game.
- **First-move window.** Each side has 30 seconds (`FIRST_MOVE_SECONDS`) for their first move, counted from the start and then from White's first move. `chess.abort_if_unstarted` aborts (unrated) a game that misses it; `submit_move` and `claim_timeout` both apply it, and the game room counts it down and calls `claim_timeout` at zero. `chess.current_game(user)` settles stale games before deciding whether a player is free.
- **Clocks are server-side.** `white_ms` / `black_ms` are the remaining time at the start of the current turn and `turn_started_at` is when it began (null until White's first move). The server deducts elapsed time on each move and decides timeouts; browsers only display and call `claim_timeout` when a clock reaches zero. `server_time()` lets the client correct for clock skew.
- **Elo payout** happens exactly once, in `chess.finish_game`, using `elo_new_rating()` (same rules as `lib/rating.ts`). Results, before/after ratings, deltas and PGN are stored on the game row.
- **Realtime:** Postgres Changes on `games` (channel `game-db:<id>`) carry the authoritative row; clients keep the highest `version`. Broadcast on private channel `game:<id>` carries moves instantly (`move`, `resync` events); only seated players may send (RLS on `realtime.messages`). Broadcast is an optimisation: the game must keep working from Postgres Changes alone.
- **Client:** `components/online/OnlineGame.tsx` shows confirmed moves plus pending (unconfirmed) moves on top, retries `submit_move` while the server reports "board has changed" (opponent's move not yet saved), and resyncs on any other error. After the game, `PostGameActions` offers a rematch (a challenge with `rematch_of`, colours reversed) and "New <clock>" (straight back into the queue).
- **Changing the engine:** keep chess.js parity. Test the SQL locally before shipping (e.g. PGlite with stubbed `auth`/`realtime` schemas: perft counts plus random games compared move-by-move against chess.js).

## Live Club (matchmaking, friends, challenges)

Schema sections 6 to 8. All writes go through `security definer` RPCs; the tables are select-only (own rows) under RLS and are in the `supabase_realtime` publication.

- **Time controls:** 1+0 Bullet, 3+0 and 5+0 Blitz, 10+0 and 15+0 Rapid (`TIME_CONTROLS` in `lib/online.ts`; the SQL checks the same five values in `games`, `match_queue` and `challenges`).
- **Quick play (`match_queue`):** `join_queue(seconds)` pairs atomically (one advisory lock per clock) with the nearest rating waiting, or queues you. The waiting player learns of the match when their queue row gains a `game_id` (Realtime) or from `queue_heartbeat()` (every 8 s; entries not seen for 30 s are never paired). `leave_queue()` returns the game if a match beat the cancel. `queue_stats()` (public) counts players waiting per clock.
- **Friends (`friendships`):** one row per pair, `pending` until the addressee accepts. `send_friend_request` (asking someone who already asked you accepts it), `respond_friend_request`, `remove_friend` (unfriend, withdraw or decline).
- **Challenges (`challenges`):** live invites that expire after 60 s. `send_challenge(target, seconds, color, rematch_of)` works for accepted friends, or as a rematch of a finished game between the two; a mirror challenge already pending is accepted at once. `respond_challenge` starts the game (both players must be free); `cancel_challenge` withdraws.
- **Presence:** private Realtime channel `club:presence` (members only, policies on `realtime.messages`), keyed by user id, payload `{ username, rating, status: online | searching | playing, game }`.
- **Client:** `components/live/LiveProvider.tsx` wraps the app (keyed by player in `app/layout.tsx`) and owns presence, the queue (a search survives navigation; a keepalive `leave_queue` fires when the tab closes), challenges, friends and notices. Read it with `useLive()`. UI: `LiveToasts` (invites with a 60 s fuse, notices; held back only on the board of your own live game), `LiveStatus` (nav pill, or a bar under the nav on phones), `ChallengeDialog`, `ChallengeButton`, `FriendToggle`; pages `/play` (`QuickPlay`, `FriendsPanel`, `LiveGames`) and `/friends` (`FriendsBoard`). Pure types and helpers are in `lib/live.ts`.
- **Realtime caveats:** Postgres Changes filters do not deliver another player's DELETEs, so friend lists also refresh on focus and every minute. Open challenges are re-fetched on focus and on a safety-net timer (every 20 s while the live channel is joined, every 4 s while it is not), and outgoing challenges are polled while pending. Polling and Realtime both feed `onChallengeRow`, so each invite rings once.
- **Testing:** test SQL changes locally (PGlite with stubbed `auth`/`realtime` schemas) before asking for the schema to be re-run in Supabase.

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

## Design System

A design-engineered chess club. Two worlds, like a chessboard: **ink** (the app) and **paper** (editorial sections, footer, login panel), plus one signal colour, **vermilion** (the falling flag). Tokens live in `app/globals.css` (`@theme`).

- **Palette:** ink surfaces `night` < `panel` < `raised` < `hover`; text `fg` > `fg-2` > `fg-3`; hairlines `line`, `line-strong`. Paper: `paper`, `paper-2`, `paper-3`, text `ink`, `ink-2`, hairline `paper-line`. `signal` for the primary action, eyebrows, check, live states and low time; `win` for gains and online presence.
- **Type:** one sans family, Instrument Sans, for every headline and sentence. Headlines are weight 600 with tight tracking (around -0.045em at display sizes), `text-balance`, sentence case, one colour, and usually no closing full stop. No serif, no italic flourishes, no coloured accent words: emphasis comes from size, weight and space. Vary the shape of headlines (statements, short imperatives, names) instead of repeating one rhythm. All chess data is mono (JetBrains Mono): notation, clocks, ratings, coordinates, counters. `label` is the uppercase mono label (eyebrows are `label text-signal`).
- **Buttons:** `button()` in `lib/ui.ts`. Keycaps with a hard bottom edge that press down on `:active` (`primary` vermilion, `paper`, `secondary`, `ghost`, `danger`). One primary per view.
- **Motion primitives** (`components/ui/`): `SpotlightCard` (pointer-follow light), `NumberTicker` (counts on first view), `Reveal` (blur-fade on scroll), `SegmentedControl` (radio group with sliding thumb), `LiveDot`, `PlayerAvatar` (crest tile with a presence dot). CSS: `.border-beam`, `.shimmer`, `.sonar` (searching rings), `checker-field`, `animate-marquee`, `animate-toast`. Everything respects `prefers-reduced-motion`.
- **Board:** `ChessBoardView` takes a `BoardTheme` from `lib/board-theme.ts` (Graphite default, Walnut, Tournament, Glacier; remembered per browser, `T` cycles). Rounded board, mono coordinates in the corner squares, amber last move, vermilion check.
- **Game room:** `GameShell` (board + one rail; phones stack opponent, board, you, rail), `PlayerStrip` (crest tile, mono rating, clock plate with a time bar), `Scoresheet` (mono, click a move to view that position). `lib/use-game-view.ts` provides history browsing and shortcuts: ←/→/Home/End, F flip, M mute, T theme.
- **Heraldry:** `components/Heraldry.tsx`. Each court title bears a heraldic ordinary (Peasant plain, Townsguard pale, Page bend, Squire chevron, Knight cross, Baron saltire; Duke fess with coronet; Grand Monarch quarterly with crown). `BrandMark` is the club's quarterly arms with vermilion quarters.
- **Home:** `ScrollyHero` replays the Immortal Game as the page scrolls (four chapters: rated chess, quick play, friends, titles; section rail), then the openings marquee, the paper bento with live stats, a closing CTA and the paper `Footer`.
- **Never:** gradient or glowing text, italic or serif display type, accent words, generic icon sets for heraldry, unverified quotes. Lucide icons are for UI controls only.
- **Copy:** the voice of a modern competitive platform: specific, direct, minimal. Say what is true and concrete (time controls, Elo, what the server does) instead of slogans. Results read the way players expect ("You won", "White wins · by checkmate", "Draw · by repetition"). No idioms or tavern clichés ("pull up a chair", "take your seat"), no medieval role-play in copy (battle, realm, truce, court, summons), no claims the system can't back up. The medieval flavour lives only in the title names and the heraldic crests. All UI copy is sentence case. Database error messages are UI copy too (`supabase/schema.sql`); keep "The board has changed" verbatim, the client matches on it.

## Sound

`lib/audio.ts` plays everything through one synthesized room (convolution reverb). Kinds: `move`, `capture`, `check`, `gameover` (bronze bell), `start` (a knock and a small bell as a game begins) and `notify` (a rising hand bell for invites). Call `primeAudio()` inside a click when a sound will follow later without one (the matchmaking queue). Move and capture are physically modelled wooden impacts rendered in `lib/audio-synthesis.ts` (pure functions, randomised per hit): a contact pulse exciting damped board and piece modes, with a constant loss factor (tau = 1 / (pi f eta)). A capture is a piece-on-piece clack fused ~17 ms ahead of a heavier strike. When tuning, measure rather than guess: render with the synthesis functions in Node and check level, spectral balance and decay.

## Conventions

- Default to React Server Components; add `"use client"` only where interactivity is needed (board, realtime subscriptions, forms).
- Use the `@/*` import alias for project-root imports.
- Keep code identifiers plain English (e.g. `rating`, `title`, not `honour`).

## Commands

- `npm run dev`: start the dev server
- `npm run build`: production build (must pass cleanly before considering work done)
- `npm run lint`: ESLint
