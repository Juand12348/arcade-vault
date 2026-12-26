-- Solo lectura. Todas las filas deben salir con ok = true.
with
privs as (
  select r.rol, t.tabla,
         coalesce(string_agg(p.priv, ',' order by p.n)
                  filter (where has_table_privilege(r.rol, 'public.' || t.tabla, p.priv)), '') as tiene
  from unnest(array['anon', 'authenticated', 'supabase_auth_admin']) r(rol)
  cross join unnest(array['games', 'scores', 'profiles', 'signup_attempts']) t(tabla)
  cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'])
             with ordinality p(priv, n)
  group by r.rol, t.tabla
),
esperado(rol, tabla, debe) as (
  values
    ('anon', 'games', 'SELECT'), ('anon', 'scores', 'SELECT'),
    ('anon', 'profiles', 'SELECT'), ('anon', 'signup_attempts', ''),
    ('authenticated', 'games', 'SELECT'), ('authenticated', 'scores', 'SELECT,INSERT'),
    ('authenticated', 'profiles', 'SELECT'), ('authenticated', 'signup_attempts', ''),
    ('supabase_auth_admin', 'signup_attempts', 'SELECT,INSERT,DELETE')
)
select 'permisos ' || e.rol || ' en ' || e.tabla as control, p.tiene = e.debe as ok
from esperado e join privs p using (rol, tabla)

union all
select 'RLS en ' || t, coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || t)), false)
from unnest(array['games', 'scores', 'profiles', 'signup_attempts']) t

union all
select 'solo las 5 políticas esperadas',
       coalesce(string_agg(tablename || ':' || policyname || ':' || cmd || ':' || roles::text, ' | '
                           order by tablename, policyname), '') =
       'games:games_select_public:SELECT:{anon,authenticated} | '
    || 'profiles:profiles_select_public:SELECT:{public} | '
    || 'scores:scores_insert_authenticated:INSERT:{authenticated} | '
    || 'scores:scores_select_public:SELECT:{anon,authenticated} | '
    || 'signup_attempts:Solo el servicio de Auth:ALL:{supabase_auth_admin}'
from pg_policies where schemaname = 'public'

union all
select r || ' no usa la secuencia de signup_attempts',
       not has_sequence_privilege(r, 'public.signup_attempts_id_seq', 'USAGE,SELECT,UPDATE')
from unnest(array['anon', 'authenticated']) r

union all
select r || ' no ejecuta ' || f, not has_function_privilege(r, f, 'EXECUTE')
from unnest(array['anon', 'authenticated']) r
cross join unnest(array['public.handle_new_user()', 'public.hook_before_user_created(jsonb)',
                        'public.rls_auto_enable()']) f

union all
select 'Auth ejecuta el hook de registro',
       has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'EXECUTE')

union all
select 'search_path fijado y definer correcto en ' || f.nombre,
       coalesce((select prosecdef = f.definer and proconfig::text like '%search_path=%'
                 from pg_proc where pronamespace = 'public'::regnamespace and proname = f.nombre), false)
from (values ('handle_new_user', true), ('rls_auto_enable', true),
             ('hook_before_user_created', false)) f(nombre, definer)

union all
select 'trigger on_auth_user_created en auth.users',
       exists (select 1 from pg_trigger
               where tgname = 'on_auth_user_created' and tgrelid = 'auth.users'::regclass and tgenabled = 'O')

union all
select 'event trigger ensure_rls',
       exists (select 1 from pg_event_trigger where evtname = 'ensure_rls' and evtenabled = 'O')

union all
select 'índices', count(*) = 2
from pg_indexes
where schemaname = 'public' and indexname in ('scores_game_score_idx', 'signup_attempts_ip_created_at_idx')

union all
select 'constraints (3 checks, 1 unique, 2 foreign keys)',
       count(*) filter (where contype = 'c') = 3
       and count(*) filter (where contype = 'u') = 1
       and count(*) filter (where contype = 'f') = 2
from pg_constraint where connamespace = 'public'::regnamespace

union all
select 'catálogo con los 5 juegos',
       string_agg(id || '=' || title, ',' order by id) =
       'arkanoid=ARKANOID,asteroids=ASTEROIDS,frogger=FROGGER,snake=SNAKE,tetris=TETRIS'
from public.games

order by ok, control;
