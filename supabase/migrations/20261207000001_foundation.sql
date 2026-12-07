-- FILFOS — Phase 0 : socle (profils, rôles, éditions, commissions, audit, paramètres)

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_role as enum (
  'admin', 'direction', 'commission_lead', 'member', 'protocol', 'finance', 'communication'
);
create type public.edition_status as enum ('preparation', 'active', 'archived');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  job_title text,
  phone text,
  role public.app_role not null default 'member',
  is_active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.editions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  year integer not null check (year between 2000 and 2100),
  theme text,
  city text,
  country text,
  venue text,
  start_date date,
  end_date date,
  timezone text not null default 'GMT',
  currency text not null default 'XOF',
  status public.edition_status not null default 'preparation',
  is_current boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint editions_dates_ok check (end_date is null or start_date is null or end_date >= start_date)
);
create unique index editions_one_current on public.editions (is_current) where is_current;

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  description text,
  lead_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (edition_id, name)
);
create index commissions_edition_idx on public.commissions (edition_id);

create table public.commission_members (
  commission_id uuid not null references public.commissions (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (commission_id, profile_id)
);
create index commission_members_profile_idx on public.commission_members (profile_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index audit_log_table_record_idx on public.audit_log (table_name, record_id);
create index audit_log_created_idx on public.audit_log (created_at desc);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Fonctions d'autorisation (security definer : lisent profiles sans boucle RLS)
-- ---------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active
$$;

create or replace function public.is_active_user()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
$$;

create or replace function public.has_any_role(roles public.app_role[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.current_app_role() = any (roles), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'admin', false)
$$;

create or replace function public.is_commission_lead(cid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.commissions c
    where c.id = cid and c.lead_id = auth.uid() and public.is_active_user()
  )
$$;

create or replace function public.edition_is_writable(eid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.editions e where e.id = eid and e.status <> 'archived')
$$;

-- ---------------------------------------------------------------------------
-- Triggers utilitaires
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger editions_updated_at before update on public.editions
  for each row execute function public.set_updated_at();
create trigger commissions_updated_at before update on public.commissions
  for each row execute function public.set_updated_at();

-- Journal d'audit générique
create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.audit_log (table_name, record_id, action, old_data, new_data, actor_id)
  values (
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', null),
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    auth.uid()
  );
  return coalesce(new, old);
end;
$$;

create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function public.audit_row();
create trigger editions_audit after insert or update or delete on public.editions
  for each row execute function public.audit_row();
create trigger commissions_audit after insert or update or delete on public.commissions
  for each row execute function public.audit_row();

-- Création automatique du profil à la création d'un compte Auth
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  wanted text := new.raw_app_meta_data ->> 'role';
  r public.app_role := 'member';
begin
  if wanted in ('admin', 'direction', 'commission_lead', 'member', 'protocol', 'finance', 'communication') then
    r := wanted::public.app_role;
  end if;
  insert into public.profiles (id, email, full_name, role, must_change_password)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    r,
    coalesce((new.raw_app_meta_data ->> 'must_change_password')::boolean, false)
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Synchronisation de l'e-mail
create or replace function public.sync_user_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function public.sync_user_email();

-- Protection des champs sensibles du profil
create or replace function public.protect_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  -- Les appels système (clé secrète, triggers Auth) n'ont pas d'utilisateur : autorisés.
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email
       or (new.must_change_password is distinct from old.must_change_password and new.must_change_password) then
      raise exception 'Modification non autorisée de ce profil' using errcode = '42501';
    end if;
  end if;

  -- Il doit toujours rester au moins un administrateur actif.
  if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active) then
    if not exists (
      select 1 from public.profiles p
      where p.role = 'admin' and p.is_active and p.id <> old.id
    ) then
      raise exception 'Impossible : il doit rester au moins un administrateur actif' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile();

-- Une seule édition « en cours »
create or replace function public.ensure_single_current_edition()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.is_current then
    update public.editions set is_current = false where is_current and id <> new.id;
  end if;
  return new;
end;
$$;

create trigger editions_single_current before insert or update of is_current on public.editions
  for each row when (new.is_current) execute function public.ensure_single_current_edition();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.editions enable row level security;
alter table public.commissions enable row level security;
alter table public.commission_members enable row level security;
alter table public.audit_log enable row level security;
alter table public.app_settings enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (public.is_active_user());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid() and public.is_active_user())
  with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- insert / delete : uniquement par le système (triggers Auth, clé secrète côté serveur)

-- editions
create policy editions_select on public.editions for select to authenticated
  using (public.is_active_user());
create policy editions_insert on public.editions for insert to authenticated
  with check (public.is_admin());
create policy editions_update on public.editions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy editions_delete on public.editions for delete to authenticated
  using (public.is_admin());

-- commissions
create policy commissions_select on public.commissions for select to authenticated
  using (public.is_active_user());
create policy commissions_insert on public.commissions for insert to authenticated
  with check (public.has_any_role(array['admin', 'direction']::public.app_role[])
              and public.edition_is_writable(edition_id));
create policy commissions_update on public.commissions for update to authenticated
  using (public.has_any_role(array['admin', 'direction']::public.app_role[])
         and public.edition_is_writable(edition_id))
  with check (public.has_any_role(array['admin', 'direction']::public.app_role[])
              and public.edition_is_writable(edition_id));
create policy commissions_delete on public.commissions for delete to authenticated
  using (public.has_any_role(array['admin', 'direction']::public.app_role[])
         and public.edition_is_writable(edition_id));

-- commission_members
create policy commission_members_select on public.commission_members for select to authenticated
  using (public.is_active_user());
create policy commission_members_write on public.commission_members for all to authenticated
  using (
    (public.has_any_role(array['admin', 'direction']::public.app_role[]) or public.is_commission_lead(commission_id))
    and public.edition_is_writable((select c.edition_id from public.commissions c where c.id = commission_id))
  )
  with check (
    (public.has_any_role(array['admin', 'direction']::public.app_role[]) or public.is_commission_lead(commission_id))
    and public.edition_is_writable((select c.edition_id from public.commissions c where c.id = commission_id))
  );

-- audit_log : lecture Admin et Direction ; écriture uniquement par triggers
create policy audit_log_select on public.audit_log for select to authenticated
  using (public.has_any_role(array['admin', 'direction']::public.app_role[]));

-- app_settings
create policy app_settings_select on public.app_settings for select to authenticated
  using (public.is_active_user());
create policy app_settings_write on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Droits : rien pour les visiteurs anonymes
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.editions, public.commissions, public.commission_members,
  public.audit_log, public.app_settings from anon;
grant select, insert, update, delete on public.profiles, public.editions, public.commissions,
  public.commission_members, public.app_settings to authenticated;
grant select on public.audit_log to authenticated;

revoke execute on function public.current_app_role(), public.is_active_user(),
  public.has_any_role(public.app_role[]), public.is_admin(), public.is_commission_lead(uuid),
  public.edition_is_writable(uuid) from public, anon;
grant execute on function public.current_app_role(), public.is_active_user(),
  public.has_any_role(public.app_role[]), public.is_admin(), public.is_commission_lead(uuid),
  public.edition_is_writable(uuid) to authenticated;
revoke execute on function public.handle_new_user(), public.sync_user_email(), public.audit_row(),
  public.protect_profile(), public.ensure_single_current_edition(), public.set_updated_at()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Comptes déjà existants (créés avant cette migration)
-- ---------------------------------------------------------------------------
insert into public.profiles (id, email, full_name, role)
select u.id, coalesce(u.email, ''), coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  case when u.raw_app_meta_data ->> 'role' = 'admin' then 'admin'::public.app_role else 'member'::public.app_role end
from auth.users u
on conflict (id) do nothing;

insert into public.app_settings (key, value) values
  ('default_timezone', '"GMT"'),
  ('default_currency', '"XOF"'),
  ('default_commissions', '["Protocole", "Logistique", "Communication", "Programme", "Partenariats", "Accueil"]')
on conflict (key) do nothing;
