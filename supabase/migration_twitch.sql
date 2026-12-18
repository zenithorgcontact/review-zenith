-- Connexion Twitch : à exécuter une fois dans SQL Editor (déjà inclus dans schema.sql).
alter table public.roster add column if not exists twitch text;  -- pseudo Twitch (login)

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
