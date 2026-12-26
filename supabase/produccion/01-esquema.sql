-- Esquema inicial de producción (estado de dev a 2026-12-26).
-- Ejecutar UNA vez en el SQL Editor del proyecto de PRODUCCIÓN, vacío.
-- Todo va en una transacción: si algo falla, no se aplica nada.
begin;

-- RLS automático en las tablas nuevas de public -------------------------------
create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path to 'pg_catalog'
as $$
declare
  cmd record;
  tbl name;
begin
  for cmd in
    select * from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
  loop
    if cmd.schema_name = 'public' then
      begin
        select c.relname into tbl from pg_catalog.pg_class c where c.oid = cmd.objid;
        execute format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        raise log 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      exception
        when others then
          raise log 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      end;
    end if;
  end loop;
end;
$$;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();

-- Tablas -----------------------------------------------------------------------
create table public.games (
  id         text primary key,
  title      text not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id         uuid primary key default gen_random_uuid(),
  game_id    text not null references public.games(id),
  name       text not null check (char_length(name) between 1 and 10),
  score      integer not null check (score >= 0 and score <= 10000000),
  created_at timestamptz not null default now()
);
create index scores_game_score_idx on public.scores (game_id, score desc, created_at);

create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null unique check (username ~ '^[A-Z0-9_]{3,10}$'),
  created_at timestamptz not null default now()
);

create table public.signup_attempts (
  id         bigint generated always as identity primary key,
  ip         inet not null,
  created_at timestamptz not null default now()
);
create index signup_attempts_ip_created_at_idx on public.signup_attempts (ip, created_at);

-- Permisos: explícitos, sin depender de los valores por defecto del proyecto ----
alter table public.games           enable row level security;
alter table public.scores          enable row level security;
alter table public.profiles        enable row level security;
alter table public.signup_attempts enable row level security;

revoke all on table public.games, public.scores, public.profiles, public.signup_attempts
  from public, anon, authenticated;
revoke all on sequence public.signup_attempts_id_seq from public, anon, authenticated;

grant all on table public.games, public.scores, public.profiles, public.signup_attempts to service_role;
grant all on sequence public.signup_attempts_id_seq to service_role;
grant select on table public.games, public.profiles to anon, authenticated;
grant select on table public.scores to anon;
grant select, insert on table public.scores to authenticated;
grant select, insert, delete on table public.signup_attempts to supabase_auth_admin;

create policy games_select_public on public.games
  for select to anon, authenticated using (true);
create policy scores_select_public on public.scores
  for select to anon, authenticated using (true);
create policy scores_insert_authenticated on public.scores
  for insert to authenticated with check (true);
create policy profiles_select_public on public.profiles
  for select using (true);
create policy "Solo el servicio de Auth" on public.signup_attempts
  for all to supabase_auth_admin using (true) with check (true);

-- Perfil automático al crear una cuenta ----------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  candidate text;
  suffix text;
  attempts int := 0;
begin
  if new.raw_app_meta_data->>'provider' = 'email' then
    insert into public.profiles (id, username)
    values (new.id, new.raw_user_meta_data->>'username');
    return new;
  end if;

  base := coalesce(
    nullif(new.raw_user_meta_data->>'user_name', ''),
    nullif(new.raw_user_meta_data->>'preferred_username', ''),
    nullif(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'name', ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );
  base := left(regexp_replace(upper(coalesce(base, '')), '[^A-Z0-9_]', '', 'g'), 10);
  if length(base) < 3 then
    base := 'JUGADOR';
  end if;

  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    attempts := attempts + 1;
    if attempts > 20 then
      raise exception 'No se pudo generar un username libre para %', base;
    end if;
    suffix := (10 + floor(random() * 990))::int::text;
    candidate := left(base, 10 - length(suffix)) || suffix;
  end loop;

  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Límite de registros por IP (se activa en Authentication → Hooks) -------------
create function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  client_ip inet := nullif(event->'metadata'->>'ip_address', '')::inet;
begin
  -- Sin IP no hay a quién limitar: se deja pasar en vez de bloquear todos los registros.
  if client_ip is null then
    return '{}'::jsonb;
  end if;

  -- Serializa los registros simultáneos de una misma IP.
  perform pg_advisory_xact_lock(hashtext(host(client_ip)));

  delete from public.signup_attempts where created_at < now() - interval '24 hours';

  if (select count(*) from public.signup_attempts
      where ip = client_ip and created_at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object(
      'error', jsonb_build_object('http_code', 429, 'message', 'signup_rate_limit')
    );
  end if;

  insert into public.signup_attempts (ip) values (client_ip);
  return '{}'::jsonb;
end;
$$;
grant usage on schema public to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to service_role, supabase_auth_admin;

-- Catálogo (mismos id que lib/games.ts) ----------------------------------------
insert into public.games (id, title) values
  ('asteroids', 'ASTEROIDS'),
  ('tetris', 'TETRIS'),
  ('arkanoid', 'ARKANOID'),
  ('snake', 'SNAKE'),
  ('frogger', 'FROGGER');

commit;
