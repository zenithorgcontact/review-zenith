-- =====================================================================
-- ZENITH — Salle de review · Schéma Supabase
-- À exécuter dans Supabase > SQL Editor (une seule fois).
-- Tables : roster, players, sessions, tags, debriefs, settings
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- ROSTER : les joueurs de la structure (modifiable par le coach)
-- ---------------------------------------------------------------------
create table if not exists public.roster (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,                 -- pseudo affiché (ex : SYNOZ)
  discord     text,                          -- pseudo Discord (ex : synoz_wz)
  twitch      text,                          -- pseudo Twitch (login)
  email       text,                          -- optionnel : pour lier un compte email
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

alter table public.roster add column if not exists twitch text;  -- bases créées avant l'ajout de Twitch

-- ---------------------------------------------------------------------
-- PLAYERS : comptes connectés (1 ligne par utilisateur auth) + rôle
-- ---------------------------------------------------------------------
create table if not exists public.players (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text,
  role          text not null default 'player' check (role in ('coach','player')),
  roster_id     uuid references public.roster(id) on delete set null,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- SESSIONS VOD
-- ---------------------------------------------------------------------
create table if not exists public.sessions (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  vod_url     text,
  map         text not null default 'Verdansk',
  mode        text not null default 'BR Quads',
  played_at   date not null default current_date,
  placement   int,                                   -- top final
  player_ids  uuid[] not null default '{}',          -- roster.id présents
  notes       text,
  created_by  uuid references auth.users(id) default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists sessions_player_ids_idx on public.sessions using gin (player_ids);

-- ---------------------------------------------------------------------
-- TAGS (cœur du site)
-- ---------------------------------------------------------------------
create table if not exists public.tags (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.sessions(id) on delete cascade,
  ts            int  not null default 0,               -- secondes dans la VOD
  player_ids    uuid[] not null default '{}',          -- vide + is_team = Équipe
  is_team       boolean not null default false,
  category      text not null check (category in
                  ('fight','rotation','position','gaz','comms','trade','ressources','mental')),
  verdict       text not null check (verdict in ('error','good','key')),
  error_types   text[] not null default '{}',
  good_types    text[] not null default '{}',
  fight_adv     boolean,          -- avantage plaques / nombre ?
  fight_cover   boolean,          -- couverture / hauteur ?
  fight_timing  boolean,          -- timing gaz + risque third party OK ?
  fight_result  text check (fight_result in ('won','lost','trade','avoided')),
  note          text,             -- ce qu'il fallait faire
  created_by    uuid references auth.users(id) default auth.uid(),
  created_at    timestamptz not null default now()
);
create index if not exists tags_session_idx on public.tags(session_id);
create index if not exists tags_player_ids_idx on public.tags using gin (player_ids);

-- ---------------------------------------------------------------------
-- DÉBRIEFS (1 chose réussie / 1 chose à corriger)
-- ---------------------------------------------------------------------
create table if not exists public.debriefs (
  id          uuid primary key default gen_random_uuid(),
  roster_id   uuid not null references public.roster(id) on delete cascade,
  session_id  uuid references public.sessions(id) on delete set null,
  success     text,
  fix         text,
  created_by  uuid references auth.users(id) default auth.uid(),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- SETTINGS (webhook Discord, etc.) — coach uniquement
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  key    text primary key,
  value  text
);

-- =====================================================================
-- Fonctions utilitaires
-- =====================================================================
create or replace function public.is_coach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.players where id = auth.uid() and role = 'coach');
$$;

create or replace function public.my_roster_id() returns uuid
language sql stable security definer set search_path = public as $$
  select roster_id from public.players where id = auth.uid();
$$;

-- À l'inscription : crée la ligne players, lie au roster (Discord ou email),
-- et le tout premier compte devient Coach/Admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  provider  text  := coalesce(new.raw_app_meta_data->>'provider', 'email');
  dname     text  := lower(split_part(coalesce(meta->>'name', meta->>'user_name', meta->>'preferred_username', ''), '#', 1));
  gname     text  := lower(coalesce(meta->'custom_claims'->>'global_name', meta->>'full_name', ''));
  nick      text  := lower(coalesce(meta->>'nickname', meta->>'slug', ''));
  rid       uuid;
  first_one boolean;
begin
  select id into rid from public.roster
   where (provider = 'discord' and discord is not null and dname <> '' and lower(discord) in (dname, gname))
      or (provider = 'twitch' and twitch is not null and lower(twitch) in (dname, gname, nick) and lower(twitch) <> '')
      or (email is not null and new.email is not null and lower(email) = lower(new.email))
   limit 1;
  select not exists (select 1 from public.players where role = 'coach') into first_one;
  insert into public.players (id, display_name, role, roster_id)
  values (new.id,
          coalesce(meta->>'nickname', meta->>'full_name', meta->>'name', split_part(new.email, '@', 1)),
          case when first_one then 'coach' else 'player' end,
          rid)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- Row Level Security
-- Coach : tout. Joueur : son profil, le roster, les sessions où il
-- apparaît, les tags de ces sessions, ses débriefs.
-- =====================================================================
alter table public.roster   enable row level security;
alter table public.players  enable row level security;
alter table public.sessions enable row level security;
alter table public.tags     enable row level security;
alter table public.debriefs enable row level security;
alter table public.settings enable row level security;

drop policy if exists roster_read  on public.roster;
drop policy if exists roster_write on public.roster;
create policy roster_read  on public.roster for select to authenticated using (true);
create policy roster_write on public.roster for all    to authenticated using (public.is_coach()) with check (public.is_coach());

drop policy if exists players_read  on public.players;
drop policy if exists players_write on public.players;
create policy players_read  on public.players for select to authenticated using (id = auth.uid() or public.is_coach());
create policy players_write on public.players for all    to authenticated using (public.is_coach()) with check (public.is_coach());

drop policy if exists sessions_read  on public.sessions;
drop policy if exists sessions_write on public.sessions;
create policy sessions_read  on public.sessions for select to authenticated
  using (public.is_coach() or public.my_roster_id() = any(player_ids));
create policy sessions_write on public.sessions for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

drop policy if exists tags_read  on public.tags;
drop policy if exists tags_write on public.tags;
create policy tags_read on public.tags for select to authenticated
  using (public.is_coach() or exists (
    select 1 from public.sessions s
     where s.id = tags.session_id and public.my_roster_id() = any(s.player_ids)));
create policy tags_write on public.tags for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

drop policy if exists debriefs_read  on public.debriefs;
drop policy if exists debriefs_write on public.debriefs;
create policy debriefs_read  on public.debriefs for select to authenticated
  using (public.is_coach() or roster_id = public.my_roster_id());
create policy debriefs_write on public.debriefs for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

drop policy if exists settings_all on public.settings;
create policy settings_all on public.settings for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

-- =====================================================================
-- Roster par défaut
-- =====================================================================
insert into public.roster (name, discord)
select * from (values
  ('SYNOZ',       'synoz_wz'),
  ('Sosow1.3',    'mln.8323'),
  ('Adill',       'hidaya91'),
  ('Mazza',       'mazza27100'),
  ('Lyso',        'lyzo_rl'),
  ('Tormise.asb', 'tormise_'),
  ('Hadès',       'wzhades'),
  ('P2o',         'p2oeu'),
  ('Zeldris',     'zeldris132217')
) as v(name, discord)
where not exists (select 1 from public.roster);

-- =====================================================================
-- ANALYSE AUTOMATIQUE DES LIVES (serveur d'analyse gratuit, sans IA payante)
-- Ré-exécutable : ajoute colonnes, tables et stockage si absents.
-- =====================================================================

-- Tags proposés automatiquement : verdict « À trancher » tant que le coach n'a pas décidé.
alter table public.tags drop constraint if exists tags_verdict_check;
alter table public.tags add constraint tags_verdict_check check (verdict in ('error','good','key','todo'));
alter table public.tags add column if not exists source text not null default 'coach';  -- coach | auto
alter table public.tags add column if not exists auto_event text;                       -- fight | death | gas | revive | redeploy

-- Session créée depuis un live : portion de la VOD, point de vue, résultats d'analyse.
alter table public.sessions add column if not exists live_id uuid;
alter table public.sessions add column if not exists vod_start int;
alter table public.sessions add column if not exists vod_end int;
alter table public.sessions add column if not exists pov_id uuid references public.roster(id) on delete set null;
alter table public.sessions add column if not exists track jsonb;          -- {map, points:[[t,x,y]], landing:{t,x,y}}
alter table public.sessions add column if not exists poster_url text;
alter table public.sessions add column if not exists analysis_status text; -- queued | running | done | error
alter table public.sessions add column if not exists analysis_progress int;
alter table public.sessions add column if not exists analysis_message text;

-- Lives importés (équipe ou scouting d'un joueur pro), découpés en games.
create table if not exists public.lives (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'team' check (kind in ('team','scout')),
  vod_url     text not null,
  title       text,
  mode        text,                       -- pour le scouting : BR / Resurgence…
  pro_name    text,                       -- pour le scouting : NKO, Niazen…
  pov_id      uuid references public.roster(id) on delete set null,
  played_at   date default current_date,
  status      text not null default 'queued',  -- queued | running | done | error
  progress    int  not null default 0,
  message     text,
  duration    int,
  games       jsonb not null default '[]',      -- [{index,start,end,placement,map?,landing?}]
  created_by  uuid references auth.users(id) default auth.uid(),
  created_at  timestamptz not null default now()
);

-- File d'attente lue par le serveur d'analyse.
create table if not exists public.jobs (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('split','analyze','scout')),
  live_id     uuid references public.lives(id) on delete cascade,
  session_id  uuid references public.sessions(id) on delete cascade,
  status      text not null default 'queued',  -- queued | running | done | error
  message     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists jobs_queue_idx on public.jobs(status, created_at);

-- Cartes : image de référence + zones nommées (POI) pour le scouting.
create table if not exists public.maps (
  name        text primary key,               -- Verdansk, Hajin, Rebirth Island, Zodiac…
  image_url   text,
  pois        jsonb not null default '[]',    -- [{name, x, y, w, h}] en fractions de l'image
  updated_at  timestamptz not null default now()
);

-- Spots de drop (auto depuis les lives de scouting, ou saisis à la main).
create table if not exists public.drops (
  id          uuid primary key default gen_random_uuid(),
  pro_name    text not null,
  map         text not null,
  mode        text not null default 'BR',
  x           real not null,
  y           real not null,
  played_at   date default current_date,
  event       text,                            -- tournoi, scrim, ranked…
  live_id     uuid references public.lives(id) on delete cascade,
  game_index  int,
  source      text not null default 'auto',    -- auto | manuel
  created_by  uuid references auth.users(id) default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists drops_map_idx on public.drops(map, mode);

alter table public.lives enable row level security;
alter table public.jobs  enable row level security;
alter table public.maps  enable row level security;
alter table public.drops enable row level security;

drop policy if exists lives_coach on public.lives;
create policy lives_coach on public.lives for all to authenticated using (public.is_coach()) with check (public.is_coach());
drop policy if exists jobs_coach on public.jobs;
create policy jobs_coach on public.jobs for all to authenticated using (public.is_coach()) with check (public.is_coach());
drop policy if exists maps_read on public.maps;
drop policy if exists maps_write on public.maps;
create policy maps_read  on public.maps for select to authenticated using (true);
create policy maps_write on public.maps for all to authenticated using (public.is_coach()) with check (public.is_coach());
drop policy if exists drops_read on public.drops;
drop policy if exists drops_write on public.drops;
create policy drops_read  on public.drops for select to authenticated using (true);
create policy drops_write on public.drops for all to authenticated using (public.is_coach()) with check (public.is_coach());

insert into public.maps (name) values ('Verdansk'), ('Hajin'), ('Rebirth Island'), ('Zodiac') on conflict do nothing;

-- Stockage : images des cartes et affiches de fin de game (lecture publique par lien).
insert into storage.buckets (id, name, public) values ('maps', 'maps', true), ('posters', 'posters', true)
on conflict (id) do nothing;
drop policy if exists maps_upload on storage.objects;
create policy maps_upload on storage.objects for all to authenticated
  using (bucket_id = 'maps' and public.is_coach()) with check (bucket_id = 'maps' and public.is_coach());
