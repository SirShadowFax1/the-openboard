-- =============================================================================
-- The OpenBoard: database schema
--
--   1. Player profiles (ratings, records, signup trigger)
--   2. Rating helpers (Elo, court titles)
--   3. Chess rules engine (schema "chess", internal)
--   4. Online games (table, RLS, game RPCs, Elo payouts)
--   5. Realtime (publication + broadcast authorization)
--
-- Run in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Safe to re-run: objects are created with IF NOT EXISTS / OR REPLACE, and the
-- internal "chess" schema is rebuilt from scratch each time.
--
-- Rating rules mirror lib/rating.ts and title bands mirror lib/titles.ts.
-- Keep both sides in sync (see CLAUDE.md).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Profiles: one row per auth user, created automatically on signup.
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text        not null,
  rating       integer     not null default 800,
  games_played integer     not null default 0,
  wins         integer     not null default 0,
  losses       integer     not null default 0,
  draws        integer     not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint profiles_username_format  check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  constraint profiles_rating_floor     check (rating >= 100),
  constraint profiles_counts_positive  check (wins >= 0 and losses >= 0 and draws >= 0),
  constraint profiles_games_total      check (games_played = wins + losses + draws)
);

comment on table public.profiles is 'Public player profile: username, Elo rating and record.';
comment on column public.profiles.rating is 'Elo rating. Starts at 800, never below 100.';

-- Usernames are unique regardless of case ("Arthur" and "arthur" collide).
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

-- Leaderboard ordering.
create index if not exists profiles_rating_idx
  on public.profiles (rating desc);


-- -----------------------------------------------------------------------------
-- Keep updated_at current.
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- Auto-create a profile for every new signup.
-- The username comes from the signup metadata (options.data.username). If it is
-- missing, invalid, or already taken, a fallback is generated so that signup
-- never fails because of the profile insert.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := new.raw_user_meta_data ->> 'username';
  candidate text;
begin
  if requested is null or requested !~ '^[A-Za-z0-9_]{3,20}$' then
    requested := 'player_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  candidate := requested;
  while exists (select 1 from public.profiles p where lower(p.username) = lower(candidate)) loop
    candidate := left(requested, 15) || '_' || substr(md5(random()::text), 1, 4);
  end loop;

  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- -----------------------------------------------------------------------------
-- Row Level Security
--   * Anyone (signed in or not) can read profiles: needed for the nav bar,
--     opponents' names, and leaderboards.
--   * A player may update only their own row, and only the username column
--     (enforced with column privileges below).
--   * No insert/delete policies: rows are created by the signup trigger and
--     removed by ON DELETE CASCADE when the auth user is deleted.
--   * Rating and record columns can only be changed by trusted server-side
--     code (security definer functions / service role), never by clients.
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Players can update their own profile" on public.profiles;
create policy "Players can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Column-level privileges: clients may only ever write the username.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (username) on public.profiles to authenticated;


-- -----------------------------------------------------------------------------
-- Pure rating helpers (mirror lib/rating.ts and lib/titles.ts).
-- Used by future trusted RPCs that record rated games.
-- -----------------------------------------------------------------------------

-- K = 40 for fewer than 10 rated games, 32 thereafter.
create or replace function public.elo_k_factor(games_played integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when games_played < 10 then 40 else 32 end;
$$;

-- New rating after one game. score: 1 = win, 0.5 = draw, 0 = loss.
-- floor(x + 0.5) matches JavaScript's Math.round, including negative halves.
create or replace function public.elo_new_rating(
  rating integer,
  games_played integer,
  opponent_rating integer,
  score numeric
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select greatest(
    100,
    floor(
      rating
      + public.elo_k_factor(games_played)
        * (score - 1.0 / (1.0 + power(10.0, (opponent_rating - rating) / 400.0)))
      + 0.5
    )::integer
  );
$$;

-- Court title for a rating.
create or replace function public.court_title(rating integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when rating >= 1900 then 'Grand Monarch'
    when rating >= 1600 then 'Duke'
    when rating >= 1300 then 'Baron'
    when rating >= 1000 then 'Knight'
    when rating >= 800  then 'Squire'
    when rating >= 600  then 'Page'
    when rating >= 400  then 'Townsguard'
    else 'Peasant'
  end;
$$;


-- =============================================================================
-- 3. Chess rules engine
--
-- A small, self-contained move generator so the database can referee rated
-- games without trusting either browser. It mirrors chess.js behaviour
-- (legal moves, SAN, FEN, checkmate/stalemate/draw rules).
--
-- Lives in its own schema, which is not exposed through the Supabase API and
-- has no grants for anon/authenticated. Only the security definer game RPCs
-- below call into it. Rebuilt from scratch on every run of this file.
--
-- Board: 64-character text, squares in FEN order (a8..h8, a7..h7, ..., a1..h1),
-- '.' for empty, 'PNBRQK' for White and 'pnbrqk' for Black.
-- Square index 0 = a8, 7 = h8, 56 = a1, 63 = h1. Row = index / 8 (0 = rank 8).
-- =============================================================================
drop schema if exists chess cascade;
create schema chess;
revoke all on schema chess from public;

create type chess.position as (
  board    text,
  turn     text,     -- 'w' | 'b'
  castling text,     -- subset of 'KQkq', '' when none
  ep       integer,  -- en passant target square index, -1 when none
  halfmove integer,
  fullmove integer
);

create type chess.play_result as (
  fen          text,
  san          text,
  position_key text,     -- board + turn + castling + capturable ep, for repetition
  outcome      text      -- 'checkmate' | 'stalemate' | 'insufficient' | 'fifty' | null
);

create function chess.sq_index(name text) returns integer
language sql immutable parallel safe
as $$ select (8 - substr(name, 2, 1)::integer) * 8 + (ascii(substr(name, 1, 1)) - 97) $$;

create function chess.sq_name(sq integer) returns text
language sql immutable parallel safe
as $$ select chr(97 + sq % 8) || (8 - sq / 8)::text $$;

create function chess.from_fen(fen text) returns chess.position
language plpgsql immutable set search_path = ''
as $$
declare
  parts text[] := regexp_split_to_array(trim(fen), '\s+');
  placement text := parts[1];
  c text;
  pos chess.position;
begin
  pos.board := '';
  for i in 1..length(placement) loop
    c := substr(placement, i, 1);
    if c = '/' then
      continue;
    elsif c ~ '^[1-8]$' then
      pos.board := pos.board || repeat('.', c::integer);
    elsif c ~ '^[pnbrqkPNBRQK]$' then
      pos.board := pos.board || c;
    else
      raise exception 'Invalid FEN: %', fen;
    end if;
  end loop;
  if length(pos.board) <> 64 then
    raise exception 'Invalid FEN: %', fen;
  end if;

  pos.turn := coalesce(parts[2], 'w');
  pos.castling := case when coalesce(parts[3], '-') = '-' then '' else parts[3] end;
  pos.ep := case when coalesce(parts[4], '-') = '-' then -1 else chess.sq_index(parts[4]) end;
  pos.halfmove := coalesce(parts[5], '0')::integer;
  pos.fullmove := coalesce(parts[6], '1')::integer;
  return pos;
end;
$$;

create function chess.to_fen(p chess.position, ep_text text) returns text
language plpgsql immutable set search_path = ''
as $$
declare
  out text := '';
  empty integer;
  c text;
begin
  for r in 0..7 loop
    empty := 0;
    for f in 0..7 loop
      c := substr(p.board, r * 8 + f + 1, 1);
      if c = '.' then
        empty := empty + 1;
      else
        if empty > 0 then out := out || empty::text; empty := 0; end if;
        out := out || c;
      end if;
    end loop;
    if empty > 0 then out := out || empty::text; end if;
    if r < 7 then out := out || '/'; end if;
  end loop;
  return out || ' ' || p.turn || ' ' || coalesce(nullif(p.castling, ''), '-') || ' ' || ep_text
    || ' ' || p.halfmove::text || ' ' || p.fullmove::text;
end;
$$;

-- Is square `sq` attacked by any piece of colour `by_color`?
create function chess.is_attacked(b text, sq integer, by_color text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  r integer := sq / 8;
  f integer := sq % 8;
  rr integer;
  ff integer;
  p text;
  d integer[];
  white boolean := by_color = 'w';
  pawn text := case when white then 'P' else 'p' end;
  knight text := case when white then 'N' else 'n' end;
  bishop text := case when white then 'B' else 'b' end;
  rook text := case when white then 'R' else 'r' end;
  queen text := case when white then 'Q' else 'q' end;
  king text := case when white then 'K' else 'k' end;
begin
  -- Pawns: a white pawn attacks toward rank 8, so it sits one row below the target.
  rr := r + case when white then 1 else -1 end;
  if rr between 0 and 7 then
    if f > 0 and substr(b, rr * 8 + f, 1) = pawn then return true; end if;
    if f < 7 and substr(b, rr * 8 + f + 2, 1) = pawn then return true; end if;
  end if;

  foreach d slice 1 in array array[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]] loop
    rr := r + d[1]; ff := f + d[2];
    if rr between 0 and 7 and ff between 0 and 7 and substr(b, rr * 8 + ff + 1, 1) = knight then
      return true;
    end if;
  end loop;

  foreach d slice 1 in array array[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]] loop
    rr := r + d[1]; ff := f + d[2];
    if rr between 0 and 7 and ff between 0 and 7 and substr(b, rr * 8 + ff + 1, 1) = king then
      return true;
    end if;
  end loop;

  foreach d slice 1 in array array[[-1,0],[1,0],[0,-1],[0,1]] loop
    rr := r + d[1]; ff := f + d[2];
    while rr between 0 and 7 and ff between 0 and 7 loop
      p := substr(b, rr * 8 + ff + 1, 1);
      if p <> '.' then
        if p = rook or p = queen then return true; end if;
        exit;
      end if;
      rr := rr + d[1]; ff := ff + d[2];
    end loop;
  end loop;

  foreach d slice 1 in array array[[-1,-1],[-1,1],[1,-1],[1,1]] loop
    rr := r + d[1]; ff := f + d[2];
    while rr between 0 and 7 and ff between 0 and 7 loop
      p := substr(b, rr * 8 + ff + 1, 1);
      if p <> '.' then
        if p = bishop or p = queen then return true; end if;
        exit;
      end if;
      rr := rr + d[1]; ff := ff + d[2];
    end loop;
  end loop;

  return false;
end;
$$;

create function chess.in_check(b text, color text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  k integer := position((case when color = 'w' then 'K' else 'k' end) in b) - 1;
begin
  if k < 0 then return false; end if;
  return chess.is_attacked(b, k, case when color = 'w' then 'b' else 'w' end);
end;
$$;

-- Pseudo-legal moves in UCI form ('e2e4', 'e7e8q'). May leave the king in check.
create function chess.pseudo_moves(p chess.position) returns setof text
language plpgsql immutable set search_path = ''
as $$
declare
  b text := p.board;
  white boolean := p.turn = 'w';
  them text := case when white then 'b' else 'w' end;
  piece text;
  kind text;
  target text;
  r integer; f integer; rr integer; ff integer; t integer;
  dir integer := case when white then -1 else 1 end;
  start_row integer := case when white then 6 else 1 end;
  promo_row integer := case when white then 0 else 7 end;
  promo text;
  d integer[];
  knight_steps constant integer[] := array[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  king_steps constant integer[] := array[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  rook_dirs constant integer[] := array[[-1,0],[1,0],[0,-1],[0,1]];
  bishop_dirs constant integer[] := array[[-1,-1],[-1,1],[1,-1],[1,1]];
begin
  for sq in 0..63 loop
    piece := substr(b, sq + 1, 1);
    continue when piece = '.' or (piece = upper(piece)) <> white;
    r := sq / 8; f := sq % 8; kind := lower(piece);

    if kind = 'p' then
      rr := r + dir;
      -- Pushes
      t := rr * 8 + f;
      if substr(b, t + 1, 1) = '.' then
        if rr = promo_row then
          foreach promo in array array['q','r','b','n'] loop
            return next chess.sq_name(sq) || chess.sq_name(t) || promo;
          end loop;
        else
          return next chess.sq_name(sq) || chess.sq_name(t);
          if r = start_row and substr(b, (rr + dir) * 8 + f + 1, 1) = '.' then
            return next chess.sq_name(sq) || chess.sq_name((rr + dir) * 8 + f);
          end if;
        end if;
      end if;
      -- Captures, including en passant
      foreach ff in array array[f - 1, f + 1] loop
        continue when ff < 0 or ff > 7;
        t := rr * 8 + ff;
        target := substr(b, t + 1, 1);
        if (target <> '.' and (target = upper(target)) <> white) or t = p.ep then
          if rr = promo_row then
            foreach promo in array array['q','r','b','n'] loop
              return next chess.sq_name(sq) || chess.sq_name(t) || promo;
            end loop;
          else
            return next chess.sq_name(sq) || chess.sq_name(t);
          end if;
        end if;
      end loop;

    elsif kind = 'n' or kind = 'k' then
      foreach d slice 1 in array (case when kind = 'n' then knight_steps else king_steps end) loop
        rr := r + d[1]; ff := f + d[2];
        continue when rr < 0 or rr > 7 or ff < 0 or ff > 7;
        target := substr(b, rr * 8 + ff + 1, 1);
        if target = '.' or (target = upper(target)) <> white then
          return next chess.sq_name(sq) || chess.sq_name(rr * 8 + ff);
        end if;
      end loop;

      -- Castling: king and rook on home squares, path empty, king not passing through check.
      if kind = 'k' and white and sq = 60 then
        if position('K' in p.castling) > 0 and substr(b, 62, 1) = '.' and substr(b, 63, 1) = '.'
           and substr(b, 64, 1) = 'R' and not chess.is_attacked(b, 60, them)
           and not chess.is_attacked(b, 61, them) and not chess.is_attacked(b, 62, them) then
          return next 'e1g1';
        end if;
        if position('Q' in p.castling) > 0 and substr(b, 60, 1) = '.' and substr(b, 59, 1) = '.'
           and substr(b, 58, 1) = '.' and substr(b, 57, 1) = 'R' and not chess.is_attacked(b, 60, them)
           and not chess.is_attacked(b, 59, them) and not chess.is_attacked(b, 58, them) then
          return next 'e1c1';
        end if;
      elsif kind = 'k' and not white and sq = 4 then
        if position('k' in p.castling) > 0 and substr(b, 6, 1) = '.' and substr(b, 7, 1) = '.'
           and substr(b, 8, 1) = 'r' and not chess.is_attacked(b, 4, them)
           and not chess.is_attacked(b, 5, them) and not chess.is_attacked(b, 6, them) then
          return next 'e8g8';
        end if;
        if position('q' in p.castling) > 0 and substr(b, 4, 1) = '.' and substr(b, 3, 1) = '.'
           and substr(b, 2, 1) = '.' and substr(b, 1, 1) = 'r' and not chess.is_attacked(b, 4, them)
           and not chess.is_attacked(b, 3, them) and not chess.is_attacked(b, 2, them) then
          return next 'e8c8';
        end if;
      end if;

    else
      foreach d slice 1 in array (case kind when 'b' then bishop_dirs when 'r' then rook_dirs
                                             else rook_dirs || bishop_dirs end) loop
        rr := r + d[1]; ff := f + d[2];
        while rr between 0 and 7 and ff between 0 and 7 loop
          target := substr(b, rr * 8 + ff + 1, 1);
          if target = '.' then
            return next chess.sq_name(sq) || chess.sq_name(rr * 8 + ff);
          else
            if (target = upper(target)) <> white then
              return next chess.sq_name(sq) || chess.sq_name(rr * 8 + ff);
            end if;
            exit;
          end if;
          rr := rr + d[1]; ff := ff + d[2];
        end loop;
      end loop;
    end if;
  end loop;
end;
$$;

-- Apply a pseudo-legal UCI move. Does not check legality.
create function chess.apply_move(p chess.position, uci text) returns chess.position
language plpgsql immutable set search_path = ''
as $$
declare
  b text := p.board;
  from_sq integer := chess.sq_index(substr(uci, 1, 2));
  to_sq integer := chess.sq_index(substr(uci, 3, 2));
  promo text := nullif(substr(uci, 5, 1), '');
  piece text := substr(b, from_sq + 1, 1);
  captured text := substr(b, to_sq + 1, 1);
  kind text := lower(piece);
  white boolean := p.turn = 'w';
  castling text := p.castling;
  q chess.position;
begin
  -- En passant: the captured pawn sits behind the target square.
  if kind = 'p' and to_sq = p.ep and captured = '.' then
    b := overlay(b placing '.' from to_sq + (case when white then 8 else -8 end) + 1 for 1);
    captured := case when white then 'p' else 'P' end;
  end if;

  b := overlay(b placing '.' from from_sq + 1 for 1);
  b := overlay(b placing (case when promo is null then piece
                               when white then upper(promo) else lower(promo) end)
               from to_sq + 1 for 1);

  -- Castling also moves the rook.
  if kind = 'k' and abs(to_sq - from_sq) = 2 then
    if to_sq = 62 then
      b := overlay(overlay(b placing '.' from 64 for 1) placing 'R' from 62 for 1);
    elsif to_sq = 58 then
      b := overlay(overlay(b placing '.' from 57 for 1) placing 'R' from 60 for 1);
    elsif to_sq = 6 then
      b := overlay(overlay(b placing '.' from 8 for 1) placing 'r' from 6 for 1);
    elsif to_sq = 2 then
      b := overlay(overlay(b placing '.' from 1 for 1) placing 'r' from 4 for 1);
    end if;
  end if;

  -- Castling rights are lost when the king moves or a rook leaves / is captured on its corner.
  if piece = 'K' then castling := translate(castling, 'KQ', ''); end if;
  if piece = 'k' then castling := translate(castling, 'kq', ''); end if;
  if from_sq = 63 or to_sq = 63 then castling := replace(castling, 'K', ''); end if;
  if from_sq = 56 or to_sq = 56 then castling := replace(castling, 'Q', ''); end if;
  if from_sq = 7 or to_sq = 7 then castling := replace(castling, 'k', ''); end if;
  if from_sq = 0 or to_sq = 0 then castling := replace(castling, 'q', ''); end if;

  q.board := b;
  q.turn := case when white then 'b' else 'w' end;
  q.castling := castling;
  q.ep := case when kind = 'p' and abs(to_sq - from_sq) = 16 then (from_sq + to_sq) / 2 else -1 end;
  q.halfmove := case when kind = 'p' or captured <> '.' then 0 else p.halfmove + 1 end;
  q.fullmove := p.fullmove + case when white then 0 else 1 end;
  return q;
end;
$$;

create function chess.legal_moves(p chess.position) returns setof text
language plpgsql immutable set search_path = ''
as $$
declare
  m text;
begin
  for m in select chess.pseudo_moves(p) loop
    if not chess.in_check((chess.apply_move(p, m)).board, p.turn) then
      return next m;
    end if;
  end loop;
end;
$$;

-- Same rule as chess.js: K v K, K+minor v K, or only bishops all on one square colour.
create function chess.insufficient_material(b text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  pieces text := regexp_replace(b, '[.Kk]', '', 'g');
  light integer := 0;
  dark integer := 0;
begin
  if length(pieces) = 0 then return true; end if;
  if length(pieces) = 1 and lower(pieces) in ('b', 'n') then return true; end if;
  if pieces ~ '^[Bb]+$' then
    for sq in 0..63 loop
      if lower(substr(b, sq + 1, 1)) = 'b' then
        if (sq / 8 + sq % 8) % 2 = 0 then light := light + 1; else dark := dark + 1; end if;
      end if;
    end loop;
    return light = 0 or dark = 0;
  end if;
  return false;
end;
$$;

-- Can `color` still deliver mate? Used when the opponent flags: a lone king or
-- king + single minor piece cannot win on time, so the game is drawn instead.
create function chess.has_mating_material(b text, color text) returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when color = 'w' then regexp_replace(b, '[^PRQ]', '', 'g') <> ''
                       or length(regexp_replace(b, '[^NB]', '', 'g')) >= 2
    else regexp_replace(b, '[^prq]', '', 'g') <> ''
      or length(regexp_replace(b, '[^nb]', '', 'g')) >= 2
  end
$$;

-- Standard Algebraic Notation, matching chess.js (disambiguation, =Q, +, #).
create function chess.san(p chess.position, uci text, legal text[], gives_check boolean, gives_mate boolean)
returns text
language plpgsql immutable set search_path = ''
as $$
declare
  from_sq integer := chess.sq_index(substr(uci, 1, 2));
  to_sq integer := chess.sq_index(substr(uci, 3, 2));
  promo text := nullif(substr(uci, 5, 1), '');
  piece text := substr(p.board, from_sq + 1, 1);
  kind text := lower(piece);
  capture boolean := substr(p.board, to_sq + 1, 1) <> '.' or (kind = 'p' and to_sq = p.ep);
  ambiguities integer := 0;
  same_rank integer := 0;
  same_file integer := 0;
  other integer;
  m text;
  disambiguation text := '';
  out text;
begin
  if kind = 'k' and abs(to_sq - from_sq) = 2 then
    out := case when to_sq > from_sq then 'O-O' else 'O-O-O' end;
  elsif kind = 'p' then
    out := case when capture then substr(uci, 1, 1) || 'x' else '' end || substr(uci, 3, 2)
      || case when promo is not null then '=' || upper(promo) else '' end;
  else
    foreach m in array legal loop
      other := chess.sq_index(substr(m, 1, 2));
      continue when other = from_sq or chess.sq_index(substr(m, 3, 2)) <> to_sq
        or substr(p.board, other + 1, 1) <> piece;
      ambiguities := ambiguities + 1;
      if other / 8 = from_sq / 8 then same_rank := same_rank + 1; end if;
      if other % 8 = from_sq % 8 then same_file := same_file + 1; end if;
    end loop;
    if ambiguities > 0 then
      disambiguation := case
        when same_rank > 0 and same_file > 0 then substr(uci, 1, 2)
        when same_file > 0 then substr(uci, 2, 1)
        else substr(uci, 1, 1)
      end;
    end if;
    out := upper(kind) || disambiguation || case when capture then 'x' else '' end || substr(uci, 3, 2);
  end if;

  return out || case when gives_mate then '#' when gives_check then '+' else '' end;
end;
$$;

-- Validate and play one move. Raises if the move is illegal.
create function chess.play(fen text, uci text) returns chess.play_result
language plpgsql immutable set search_path = ''
as $$
declare
  p chess.position := chess.from_fen(fen);
  legal text[];
  replies text[];
  q chess.position;
  check_given boolean;
  ep_text text := '-';
  res chess.play_result;
begin
  legal := array(select chess.legal_moves(p));
  if not (uci = any(legal)) then
    raise exception 'That move is not legal.' using errcode = 'PT422';
  end if;

  q := chess.apply_move(p, uci);
  replies := array(select chess.legal_moves(q));
  check_given := chess.in_check(q.board, q.turn);

  -- Like chess.js, only record the en passant square when a capture there is legal.
  if q.ep >= 0 and exists (
    select 1 from unnest(replies) m
    where chess.sq_index(substr(m, 3, 2)) = q.ep
      and lower(substr(q.board, chess.sq_index(substr(m, 1, 2)) + 1, 1)) = 'p'
  ) then
    ep_text := chess.sq_name(q.ep);
  end if;

  res.fen := chess.to_fen(q, ep_text);
  res.san := chess.san(p, uci, legal, check_given, check_given and cardinality(replies) = 0);
  res.position_key := q.board || ' ' || q.turn || ' ' || coalesce(nullif(q.castling, ''), '-') || ' ' || ep_text;
  res.outcome := case
    when cardinality(replies) = 0 and check_given then 'checkmate'
    when cardinality(replies) = 0 then 'stalemate'
    when chess.insufficient_material(q.board) then 'insufficient'
    when q.halfmove >= 100 then 'fifty'
  end;
  return res;
end;
$$;

-- Repetition key of a FEN, in the same form play() produces.
create function chess.position_key(fen text) returns text
language sql immutable set search_path = ''
as $$
  select (chess.from_fen(fen)).board || ' ' || split_part(fen, ' ', 2) || ' ' || split_part(fen, ' ', 3)
    || ' ' || split_part(fen, ' ', 4)
$$;


-- =============================================================================
-- 4. Online games
-- =============================================================================
create table if not exists public.games (
  id                  uuid        primary key default gen_random_uuid(),
  created_by          uuid        references public.profiles (id) on delete set null,
  white_id            uuid        references public.profiles (id) on delete set null,
  black_id            uuid        references public.profiles (id) on delete set null,
  time_control        integer     not null,              -- seconds per side, no increment
  status              text        not null default 'waiting',
  fen                 text        not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves_uci           text[]      not null default '{}',
  moves_san           text[]      not null default '{}',
  positions           text[]      not null default '{}', -- repetition keys, starting position first
  white_ms            integer     not null,              -- remaining at the start of the current turn
  black_ms            integer     not null,
  turn_started_at     timestamptz,                       -- null until White's first move
  draw_offer          text,                              -- 'white' | 'black' | null
  result              text,                              -- 'white' | 'black' | 'draw'
  termination         text,
  pgn                 text,
  white_rating_before integer,
  white_rating_after  integer,
  white_elo_delta     integer,
  black_rating_before integer,
  black_rating_after  integer,
  black_elo_delta     integer,
  version             integer     not null default 0,    -- bumped on every update; clients keep the newest
  created_at          timestamptz not null default now(),
  started_at          timestamptz,
  ended_at            timestamptz,
  updated_at          timestamptz not null default now(),

  constraint games_time_control   check (time_control in (180, 300, 600)),
  constraint games_status         check (status in ('waiting', 'active', 'finished', 'aborted')),
  constraint games_draw_offer     check (draw_offer in ('white', 'black')),
  constraint games_result         check (result in ('white', 'black', 'draw')),
  constraint games_termination    check (termination in ('checkmate', 'resignation', 'timeout', 'stalemate',
                                                         'insufficient', 'threefold', 'fifty', 'agreement')),
  constraint games_distinct_seats check (white_id is null or black_id is null or white_id <> black_id),
  constraint games_result_when_finished check ((status = 'finished') = (result is not null))
);

comment on table public.games is 'Online games. All writes go through the game RPCs, which referee every move.';

create index if not exists games_status_created_idx on public.games (status, created_at desc);
create index if not exists games_white_idx on public.games (white_id);
create index if not exists games_black_idx on public.games (black_id);

create or replace function public.games_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.version := old.version + 1;
  return new;
end;
$$;

drop trigger if exists games_touch on public.games;
create trigger games_touch
  before update on public.games
  for each row execute function public.games_touch();

-- Anyone may read games (players, spectators, lobby). Nobody may write directly.
alter table public.games enable row level security;

drop policy if exists "Games are viewable by everyone" on public.games;
create policy "Games are viewable by everyone"
  on public.games
  for select
  to anon, authenticated
  using (true);

revoke insert, update, delete on public.games from anon, authenticated;
grant select on public.games to anon, authenticated;


-- -----------------------------------------------------------------------------
-- Internal: finish a game and pay out Elo. Runs exactly once per game: callers
-- hold the game row FOR UPDATE and only call this while status = 'active'.
-- -----------------------------------------------------------------------------
create function chess.finish_game(g public.games, p_result text, p_termination text)
returns public.games
language plpgsql
set search_path = ''
as $$
declare
  w public.profiles;
  b public.profiles;
  white_score numeric := case p_result when 'white' then 1 when 'black' then 0 else 0.5 end;
  w_after integer;
  b_after integer;
  side_to_move text := split_part(g.fen, ' ', 2);
  elapsed integer := 0;
  movetext text := '';
  result_token text := case p_result when 'white' then '1-0' when 'black' then '0-1' else '1/2-1/2' end;
begin
  -- Lock both profiles in a fixed order so concurrent finishes can't deadlock.
  perform 1 from public.profiles where id in (g.white_id, g.black_id) order by id for update;
  select * into w from public.profiles where id = g.white_id;
  select * into b from public.profiles where id = g.black_id;

  w_after := public.elo_new_rating(w.rating, w.games_played, b.rating, white_score);
  b_after := public.elo_new_rating(b.rating, b.games_played, w.rating, 1 - white_score);

  update public.profiles set
    rating = w_after,
    games_played = games_played + 1,
    wins = wins + (p_result = 'white')::integer,
    losses = losses + (p_result = 'black')::integer,
    draws = draws + (p_result = 'draw')::integer
  where id = w.id;

  update public.profiles set
    rating = b_after,
    games_played = games_played + 1,
    wins = wins + (p_result = 'black')::integer,
    losses = losses + (p_result = 'white')::integer,
    draws = draws + (p_result = 'draw')::integer
  where id = b.id;

  -- Charge the side to move for time spent on the unfinished turn.
  if g.turn_started_at is not null then
    elapsed := floor(extract(epoch from (now() - g.turn_started_at)) * 1000)::integer;
  end if;

  for i in 1..coalesce(cardinality(g.moves_san), 0) loop
    if i % 2 = 1 then movetext := movetext || ((i + 1) / 2)::text || '. '; end if;
    movetext := movetext || g.moves_san[i] || ' ';
  end loop;

  update public.games set
    status = 'finished',
    result = p_result,
    termination = p_termination,
    draw_offer = null,
    white_ms = case when side_to_move = 'w' then greatest(0, white_ms - elapsed) else white_ms end,
    black_ms = case when side_to_move = 'b' then greatest(0, black_ms - elapsed) else black_ms end,
    turn_started_at = null,
    ended_at = now(),
    white_rating_before = w.rating,
    white_rating_after = w_after,
    white_elo_delta = w_after - w.rating,
    black_rating_before = b.rating,
    black_rating_after = b_after,
    black_elo_delta = b_after - b.rating,
    pgn = '[Event "The OpenBoard Rated Game"]' || E'\n'
      || '[Site "The OpenBoard"]' || E'\n'
      || '[Date "' || to_char(coalesce(g.started_at, g.created_at) at time zone 'UTC', 'YYYY.MM.DD') || '"]' || E'\n'
      || '[White "' || w.username || '"]' || E'\n'
      || '[Black "' || b.username || '"]' || E'\n'
      || '[Result "' || result_token || '"]' || E'\n'
      || '[WhiteElo "' || w.rating || '"]' || E'\n'
      || '[BlackElo "' || b.rating || '"]' || E'\n'
      || '[TimeControl "' || g.time_control || '"]' || E'\n'
      || '[Termination "' || p_termination || '"]' || E'\n\n'
      || movetext || result_token
  where id = g.id
  returning * into g;

  return g;
end;
$$;

-- Internal: if the side to move has run out of time, finish the game.
create function chess.flag_if_expired(g public.games)
returns public.games
language plpgsql
set search_path = ''
as $$
declare
  side text := split_part(g.fen, ' ', 2);
  remaining integer;
begin
  if g.status <> 'active' or g.turn_started_at is null then
    return g;
  end if;
  remaining := (case when side = 'w' then g.white_ms else g.black_ms end)
    - floor(extract(epoch from (now() - g.turn_started_at)) * 1000)::integer;
  if remaining > 0 then
    return g;
  end if;
  -- The flagged side loses, unless the opponent cannot possibly mate.
  return chess.finish_game(
    g,
    case
      when not chess.has_mating_material((chess.from_fen(g.fen)).board, case when side = 'w' then 'b' else 'w' end)
        then 'draw'
      when side = 'w' then 'black'
      else 'white'
    end,
    'timeout'
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- Game RPCs (called from the browser with supabase.rpc). Each one locks the
-- game row, checks who is calling, and returns the updated row.
-- Error codes PTxxx become HTTP status xxx in the API response.
-- -----------------------------------------------------------------------------

-- Issue a challenge. side: 'white' | 'black' | 'random'.
create or replace function public.create_game(seconds integer, side text default 'random')
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  seat text := side;
  g public.games;
begin
  if uid is null then
    raise exception 'Sign in to issue a challenge.' using errcode = 'PT401';
  end if;
  if seconds is null or seconds not in (180, 300, 600) then
    raise exception 'Choose a time control of 3, 5 or 10 minutes.' using errcode = 'PT422';
  end if;
  if seat is null or seat not in ('white', 'black', 'random') then
    raise exception 'Choose White, Black or Random.' using errcode = 'PT422';
  end if;
  if not exists (select 1 from public.profiles where id = uid) then
    raise exception 'No player profile exists for this account.' using errcode = 'PT422';
  end if;
  if seat = 'random' then
    seat := case when random() < 0.5 then 'white' else 'black' end;
  end if;

  insert into public.games (created_by, white_id, black_id, time_control, white_ms, black_ms, positions)
  values (
    uid,
    case when seat = 'white' then uid end,
    case when seat = 'black' then uid end,
    seconds,
    seconds * 1000,
    seconds * 1000,
    array[chess.position_key('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')]
  )
  returning * into g;
  return g;
end;
$$;

-- Claim the empty seat of a waiting challenge.
create or replace function public.join_game(game_id uuid)
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  g public.games;
begin
  if uid is null then
    raise exception 'Sign in to claim a seat.' using errcode = 'PT401';
  end if;
  select * into g from public.games where id = game_id for update;
  if not found then
    raise exception 'No such battle.' using errcode = 'PT404';
  end if;
  if g.status <> 'waiting' then
    raise exception 'This seat has already been claimed.' using errcode = 'PT409';
  end if;
  if uid = g.white_id or uid = g.black_id then
    raise exception 'You cannot duel yourself.' using errcode = 'PT409';
  end if;
  if not exists (select 1 from public.profiles where id = uid) then
    raise exception 'No player profile exists for this account.' using errcode = 'PT422';
  end if;

  update public.games set
    white_id = coalesce(white_id, uid),
    black_id = coalesce(black_id, uid),
    status = 'active',
    started_at = now()
  where id = game_id
  returning * into g;
  return g;
end;
$$;

-- Play a move. ply = number of moves already played (guards against stale or
-- duplicate submissions). uci: 'e2e4', or 'e7e8q' for promotions.
create or replace function public.submit_move(game_id uuid, ply integer, uci text)
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  g public.games;
  mover text;
  remaining integer;
  played chess.play_result;
  repetitions integer;
  outcome text;
begin
  select * into g from public.games where id = game_id for update;
  if not found then
    raise exception 'No such battle.' using errcode = 'PT404';
  end if;
  if g.status <> 'active' then
    raise exception 'This battle is not in progress.' using errcode = 'PT409';
  end if;

  if uid is null or (uid is distinct from g.white_id and uid is distinct from g.black_id) then
    raise exception 'Only the players may move.' using errcode = 'PT403';
  end if;
  -- Checked before the turn, so a player who moves before the opponent's move is
  -- saved gets this retryable error rather than "not your turn".
  if ply is distinct from coalesce(cardinality(g.moves_uci), 0) then
    raise exception 'The board has changed since that move was made.' using errcode = 'PT409';
  end if;
  mover := case when split_part(g.fen, ' ', 2) = 'w' then 'white' else 'black' end;
  if uid is distinct from (case when mover = 'white' then g.white_id else g.black_id end) then
    raise exception 'It is not your turn.' using errcode = 'PT403';
  end if;
  if uci is null or uci !~ '^[a-h][1-8][a-h][1-8][qrbn]?$' then
    raise exception 'That move is not legal.' using errcode = 'PT422';
  end if;

  -- Server-side clock. Moving after your flag fell loses on time (and the move is discarded).
  g := chess.flag_if_expired(g);
  if g.status <> 'active' then
    return g;
  end if;
  remaining := case when mover = 'white' then g.white_ms else g.black_ms end;
  if g.turn_started_at is not null then
    remaining := remaining - floor(extract(epoch from (now() - g.turn_started_at)) * 1000)::integer;
  end if;

  played := chess.play(g.fen, uci);

  select count(*) + 1 into repetitions from unnest(g.positions) k where k = played.position_key;
  outcome := case
    when played.outcome in ('checkmate', 'stalemate', 'insufficient') then played.outcome
    when repetitions >= 3 then 'threefold'
    else played.outcome
  end;

  update public.games set
    fen = played.fen,
    moves_uci = moves_uci || uci,
    moves_san = moves_san || played.san,
    positions = positions || played.position_key,
    white_ms = case when mover = 'white' then remaining else white_ms end,
    black_ms = case when mover = 'black' then remaining else black_ms end,
    turn_started_at = now(),
    -- Moving declines the opponent's draw offer; your own offer stands.
    draw_offer = case when draw_offer = mover then draw_offer end
  where id = game_id
  returning * into g;

  if outcome is not null then
    g := chess.finish_game(g, case when outcome = 'checkmate' then mover else 'draw' end, outcome);
  end if;
  return g;
end;
$$;

create or replace function public.resign_game(game_id uuid)
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  g public.games;
begin
  select * into g from public.games where id = game_id for update;
  if not found then
    raise exception 'No such battle.' using errcode = 'PT404';
  end if;
  if g.status <> 'active' then
    raise exception 'This battle is not in progress.' using errcode = 'PT409';
  end if;
  if uid is null or (uid is distinct from g.white_id and uid is distinct from g.black_id) then
    raise exception 'Only the players may resign.' using errcode = 'PT403';
  end if;
  g := chess.flag_if_expired(g);
  if g.status <> 'active' then
    return g;
  end if;
  return chess.finish_game(g, case when uid = g.white_id then 'black' else 'white' end, 'resignation');
end;
$$;

-- Offer a draw, or accept the opponent's standing offer.
create or replace function public.offer_draw(game_id uuid)
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  g public.games;
  me text;
begin
  select * into g from public.games where id = game_id for update;
  if not found then
    raise exception 'No such battle.' using errcode = 'PT404';
  end if;
  if g.status <> 'active' then
    raise exception 'This battle is not in progress.' using errcode = 'PT409';
  end if;
  me := case when uid = g.white_id then 'white' when uid = g.black_id then 'black' end;
  if me is null then
    raise exception 'Only the players may offer a truce.' using errcode = 'PT403';
  end if;
  g := chess.flag_if_expired(g);
  if g.status <> 'active' then
    return g;
  end if;
  if g.draw_offer is not null and g.draw_offer <> me then
    return chess.finish_game(g, 'draw', 'agreement');
  end if;
  update public.games set draw_offer = me where id = game_id returning * into g;
  return g;
end;
$$;

create or replace function public.respond_draw(game_id uuid, accept boolean)
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  g public.games;
  me text;
begin
  select * into g from public.games where id = game_id for update;
  if not found then
    raise exception 'No such battle.' using errcode = 'PT404';
  end if;
  if g.status <> 'active' then
    raise exception 'This battle is not in progress.' using errcode = 'PT409';
  end if;
  me := case when uid = g.white_id then 'white' when uid = g.black_id then 'black' end;
  if me is null then
    raise exception 'Only the players may answer a truce.' using errcode = 'PT403';
  end if;
  if g.draw_offer is null or g.draw_offer = me then
    raise exception 'There is no truce to answer.' using errcode = 'PT409';
  end if;
  g := chess.flag_if_expired(g);
  if g.status <> 'active' then
    return g;
  end if;
  if accept then
    return chess.finish_game(g, 'draw', 'agreement');
  end if;
  update public.games set draw_offer = null where id = game_id returning * into g;
  return g;
end;
$$;

-- Anyone watching may ask the server to check the clock. The server decides.
create or replace function public.claim_timeout(game_id uuid)
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.games;
begin
  select * into g from public.games where id = game_id for update;
  if not found then
    raise exception 'No such battle.' using errcode = 'PT404';
  end if;
  return chess.flag_if_expired(g);
end;
$$;

-- Call off a game with no rating change: a waiting challenge at any time, or an
-- active game before both sides have moved.
create or replace function public.abort_game(game_id uuid)
returns public.games
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  g public.games;
begin
  select * into g from public.games where id = game_id for update;
  if not found then
    raise exception 'No such battle.' using errcode = 'PT404';
  end if;
  if uid is null or (uid is distinct from g.white_id and uid is distinct from g.black_id) then
    raise exception 'Only the players may call off this battle.' using errcode = 'PT403';
  end if;
  if g.status = 'waiting' or (g.status = 'active' and coalesce(cardinality(g.moves_uci), 0) < 2) then
    update public.games set status = 'aborted', turn_started_at = null, draw_offer = null, ended_at = now()
    where id = game_id
    returning * into g;
    return g;
  end if;
  raise exception 'Too late to call it off: the battle is joined.' using errcode = 'PT409';
end;
$$;

-- Database clock, so browsers can correct for their own clock skew.
create or replace function public.server_time()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now() $$;

revoke execute on function public.create_game(integer, text) from public, anon;
revoke execute on function public.join_game(uuid) from public, anon;
revoke execute on function public.submit_move(uuid, integer, text) from public, anon;
revoke execute on function public.resign_game(uuid) from public, anon;
revoke execute on function public.offer_draw(uuid) from public, anon;
revoke execute on function public.respond_draw(uuid, boolean) from public, anon;
revoke execute on function public.abort_game(uuid) from public, anon;
revoke execute on function public.games_touch() from public, anon, authenticated;
grant execute on function public.create_game(integer, text) to authenticated;
grant execute on function public.join_game(uuid) to authenticated;
grant execute on function public.submit_move(uuid, integer, text) to authenticated;
grant execute on function public.resign_game(uuid) to authenticated;
grant execute on function public.offer_draw(uuid) to authenticated;
grant execute on function public.respond_draw(uuid, boolean) to authenticated;
grant execute on function public.abort_game(uuid) to authenticated;
grant execute on function public.claim_timeout(uuid) to anon, authenticated;
grant execute on function public.server_time() to anon, authenticated;


-- =============================================================================
-- 5. Realtime
--   * Postgres Changes on public.games deliver the authoritative game state.
--   * Broadcast on private channel 'game:<id>' carries moves instantly between
--     browsers. Anyone may listen (spectators); only the two seated players may
--     send.
-- =============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'games'
     ) then
    alter publication supabase_realtime add table public.games;
  end if;
end;
$$;

do $$
begin
  if to_regclass('realtime.messages') is null then
    raise notice 'realtime.messages not found; skipping broadcast policies.';
    return;
  end if;

  drop policy if exists "Anyone can listen to game channels" on realtime.messages;
  create policy "Anyone can listen to game channels"
    on realtime.messages
    for select
    to anon, authenticated
    using (
      realtime.messages.extension = 'broadcast'
      and (select realtime.topic()) like 'game:%'
    );

  drop policy if exists "Seated players can broadcast in their game" on realtime.messages;
  create policy "Seated players can broadcast in their game"
    on realtime.messages
    for insert
    to authenticated
    with check (
      realtime.messages.extension = 'broadcast'
      and exists (
        select 1 from public.games g
        where 'game:' || g.id::text = (select realtime.topic())
          and (select auth.uid()) in (g.white_id, g.black_id)
      )
    );
end;
$$;
