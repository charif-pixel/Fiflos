-- FILFOS — Phases 1 à 8 : invités, protocole, intervenants, programme, tâches, urgences,
-- notifications, budget, médiathèque, documents.

-- ===========================================================================
-- Types
-- ===========================================================================
create type public.guest_category as enum (
  'ministre', 'ambassadeur', 'organisation_internationale', 'partenaire', 'dirigeant',
  'entrepreneur', 'journaliste', 'participant', 'autre'
);
create type public.invitation_status as enum ('a_inviter', 'invite', 'relance', 'decline');
create type public.attendance_status as enum ('en_attente', 'confirme', 'absent');
create type public.reception_status as enum ('prevu', 'en_route', 'accueilli', 'installe', 'parti');
create type public.confirmation_status as enum ('pressenti', 'invite', 'confirme', 'decline');
create type public.session_type as enum ('ceremonie', 'conference', 'panel', 'atelier', 'pause', 'autre');
create type public.session_status as enum ('prevu', 'confirme', 'reporte', 'annule');
create type public.task_priority as enum ('basse', 'normale', 'haute', 'urgente');
create type public.task_status as enum ('a_faire', 'en_cours', 'en_attente', 'termine', 'annule');
create type public.incident_severity as enum ('moyenne', 'haute', 'critique');
create type public.incident_status as enum ('ouvert', 'en_traitement', 'resolu');
create type public.expense_status as enum ('engagee', 'payee', 'en_attente', 'annulee');
create type public.media_category as enum (
  'photo', 'video', 'affiche', 'logo', 'visuel_panel', 'communique', 'discours', 'presentation', 'autre'
);
create type public.media_visibility as enum ('tous', 'communication', 'direction');
create type public.document_type as enum (
  'invitation', 'lettre_officielle', 'courrier', 'contrat', 'convention', 'rapport', 'note_interne',
  'document_protocolaire', 'autre'
);
create type public.confidentiality as enum ('interne', 'restreint', 'confidentiel');

-- ===========================================================================
-- Fonctions d'autorisation supplémentaires
-- ===========================================================================
create or replace function public.has_role_in(roles text[])
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_app_role()::text = any (roles), false) $$;

-- ===========================================================================
-- Invités et protocole
-- ===========================================================================
create table public.guests (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  first_name text not null default '',
  last_name text not null check (char_length(last_name) between 1 and 120),
  photo_path text,
  title_function text,
  organization text,
  country text,
  category public.guest_category not null default 'participant',
  email text,
  phone text,
  invitation_status public.invitation_status not null default 'a_inviter',
  attendance public.attendance_status not null default 'en_attente',
  is_vip boolean not null default false,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guests_edition_idx on public.guests (edition_id, last_name);

create table public.guest_companions (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.guests (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 160),
  role text,
  phone text,
  created_at timestamptz not null default now()
);
create index guest_companions_guest_idx on public.guest_companions (guest_id);

create table public.protocol_profiles (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  guest_id uuid not null unique references public.guests (id) on delete cascade,
  official_title text,
  precedence_rank integer,
  delegation_name text,
  arrival_at timestamptz,
  arrival_place text,
  departure_at timestamptz,
  transport_mode text,
  driver_name text,
  driver_phone text,
  vehicle text,
  accommodation text,
  room_details text,
  seating_zone text,
  seat_number text,
  special_instructions text,
  reception_status public.reception_status not null default 'prevu',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index protocol_profiles_edition_idx on public.protocol_profiles (edition_id, precedence_rank);

create table public.delegation_members (
  id uuid primary key default gen_random_uuid(),
  protocol_profile_id uuid not null references public.protocol_profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 160),
  title text,
  role text,
  created_at timestamptz not null default now()
);

-- ===========================================================================
-- Intervenants et programme
-- ===========================================================================
create table public.speakers (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  guest_id uuid references public.guests (id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 160),
  photo_path text,
  bio text,
  title_function text,
  institution text,
  country text,
  topic text,
  email text,
  phone text,
  confirmation_status public.confirmation_status not null default 'pressenti',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index speakers_edition_idx on public.speakers (edition_id, full_name);

create table public.speaker_documents (
  id uuid primary key default gen_random_uuid(),
  speaker_id uuid not null references public.speakers (id) on delete cascade,
  file_path text not null,
  file_name text not null,
  size bigint,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  capacity integer check (capacity is null or capacity >= 0),
  location text,
  created_at timestamptz not null default now(),
  unique (edition_id, name)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  type public.session_type not null default 'panel',
  title text not null check (char_length(title) between 2 and 200),
  description text,
  room_id uuid references public.rooms (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  position integer not null default 0,
  status public.session_status not null default 'prevu',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sessions_time_ok check (ends_at > starts_at)
);
create index sessions_edition_idx on public.sessions (edition_id, starts_at);

create table public.session_speakers (
  session_id uuid not null references public.sessions (id) on delete cascade,
  speaker_id uuid not null references public.speakers (id) on delete cascade,
  role text not null default 'intervenant' check (role in ('intervenant', 'moderateur')),
  speaking_order integer not null default 0,
  primary key (session_id, speaker_id)
);
create index session_speakers_speaker_idx on public.session_speakers (speaker_id);

-- ===========================================================================
-- Tâches et urgences
-- ===========================================================================
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 200),
  description text,
  assignee_id uuid references public.profiles (id) on delete set null,
  commission_id uuid references public.commissions (id) on delete set null,
  due_date date,
  priority public.task_priority not null default 'normale',
  status public.task_status not null default 'a_faire',
  is_blocked boolean not null default false,
  blocked_reason text,
  position double precision not null default 0,
  completed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_edition_idx on public.tasks (edition_id, status, due_date);
create index tasks_assignee_idx on public.tasks (assignee_id);
create index tasks_commission_idx on public.tasks (commission_id);

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);

create table public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  file_path text not null,
  file_name text not null,
  size bigint,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 200),
  description text,
  severity public.incident_severity not null default 'haute',
  status public.incident_status not null default 'ouvert',
  task_id uuid references public.tasks (id) on delete set null,
  commission_id uuid references public.commissions (id) on delete set null,
  assignee_id uuid references public.profiles (id) on delete set null,
  reported_by uuid references public.profiles (id) on delete set null,
  resolution text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index incidents_edition_idx on public.incidents (edition_id, status);

-- ===========================================================================
-- Notifications
-- ===========================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  edition_id uuid references public.editions (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, read_at, created_at desc);
create unique index notifications_dedupe_idx on public.notifications (recipient_id, dedupe_key) where dedupe_key is not null;

create table public.notification_preferences (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  reminder_days integer not null default 2 check (reminder_days between 0 and 30),
  notify_task_assigned boolean not null default true,
  notify_task_updated boolean not null default true,
  notify_deadline boolean not null default true,
  notify_overdue boolean not null default true,
  notify_incident boolean not null default true,
  notify_program boolean not null default true,
  notify_announcement boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid references public.editions (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 200),
  body text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ===========================================================================
-- Budget
-- ===========================================================================
create table public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  planned_amount numeric(16, 2) not null default 0 check (planned_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (edition_id, name)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  contact_name text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  unique (edition_id, name)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  category_id uuid references public.budget_categories (id) on delete set null,
  supplier_id uuid references public.suppliers (id) on delete set null,
  label text not null check (char_length(label) between 2 and 200),
  amount numeric(16, 2) not null check (amount >= 0),
  status public.expense_status not null default 'engagee',
  committed_at date,
  paid_at date,
  responsible_id uuid references public.profiles (id) on delete set null,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_edition_idx on public.expenses (edition_id, status);

create table public.expense_receipts (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete cascade,
  file_path text not null,
  file_name text not null,
  size bigint,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ===========================================================================
-- Médiathèque et documents
-- ===========================================================================
create table public.media_folders (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  parent_id uuid references public.media_folders (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.media_files (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  folder_id uuid references public.media_folders (id) on delete set null,
  category public.media_category not null default 'photo',
  title text not null check (char_length(title) between 1 and 200),
  description text,
  tags text[] not null default '{}',
  file_path text not null unique,
  file_name text not null,
  mime_type text,
  size bigint,
  visibility public.media_visibility not null default 'tous',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index media_files_edition_idx on public.media_files (edition_id, created_at desc);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  type public.document_type not null default 'autre',
  title text not null check (char_length(title) between 2 and 200),
  reference text,
  description text,
  document_date date,
  confidentiality public.confidentiality not null default 'interne',
  file_path text not null unique,
  file_name text not null,
  mime_type text,
  size bigint,
  is_archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_edition_idx on public.documents (edition_id, type);

-- ===========================================================================
-- Fonctions de visibilité
-- ===========================================================================
create or replace function public.can_view_task(t public.tasks)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_active_user() and (
    public.has_role_in(array['admin', 'direction'])
    or t.assignee_id = auth.uid()
    or t.created_by = auth.uid()
    or (t.commission_id is not null and public.is_commission_lead(t.commission_id))
  )
$$;

create or replace function public.can_manage_task(t public.tasks)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_active_user() and (
    public.has_role_in(array['admin', 'direction'])
    or (t.commission_id is not null and public.is_commission_lead(t.commission_id))
  )
$$;

create or replace function public.can_view_task_id(tid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select public.can_view_task(t) from public.tasks t where t.id = tid), false) $$;

create or replace function public.task_edition_writable(tid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select public.edition_is_writable(t.edition_id) from public.tasks t where t.id = tid), false) $$;

create or replace function public.can_view_media(v public.media_visibility)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_active_user() and not public.has_role_in(array['finance']) and (
    v = 'tous'
    or public.has_role_in(array['admin', 'direction'])
    or (v = 'communication' and public.has_role_in(array['communication']))
  )
$$;

create or replace function public.can_view_document(c public.confidentiality, t public.document_type)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_active_user() and (
    public.has_role_in(array['admin', 'direction'])
    or c = 'interne'
    or (c = 'restreint' and (
      (public.has_role_in(array['protocol']) and t in ('invitation', 'lettre_officielle', 'document_protocolaire'))
      or (public.has_role_in(array['finance']) and t in ('contrat', 'convention'))
      or (public.has_role_in(array['communication']) and t in ('courrier', 'rapport'))
    ))
  )
$$;

create or replace function public.can_edit_document(t public.document_type)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_active_user() and (
    public.has_role_in(array['admin', 'direction'])
    or (public.has_role_in(array['protocol']) and t in ('invitation', 'lettre_officielle', 'document_protocolaire'))
    or (public.has_role_in(array['finance']) and t in ('contrat', 'convention'))
  )
$$;

-- ===========================================================================
-- Triggers : updated_at, audit, règles métier
-- ===========================================================================
create trigger guests_updated_at before update on public.guests for each row execute function public.set_updated_at();
create trigger protocol_profiles_updated_at before update on public.protocol_profiles for each row execute function public.set_updated_at();
create trigger speakers_updated_at before update on public.speakers for each row execute function public.set_updated_at();
create trigger sessions_updated_at before update on public.sessions for each row execute function public.set_updated_at();
create trigger tasks_updated_at before update on public.tasks for each row execute function public.set_updated_at();
create trigger incidents_updated_at before update on public.incidents for each row execute function public.set_updated_at();
create trigger budget_categories_updated_at before update on public.budget_categories for each row execute function public.set_updated_at();
create trigger expenses_updated_at before update on public.expenses for each row execute function public.set_updated_at();
create trigger documents_updated_at before update on public.documents for each row execute function public.set_updated_at();

create trigger guests_audit after insert or update or delete on public.guests for each row execute function public.audit_row();
create trigger protocol_profiles_audit after insert or update or delete on public.protocol_profiles for each row execute function public.audit_row();
create trigger speakers_audit after insert or update or delete on public.speakers for each row execute function public.audit_row();
create trigger sessions_audit after insert or update or delete on public.sessions for each row execute function public.audit_row();
create trigger tasks_audit after insert or update or delete on public.tasks for each row execute function public.audit_row();
create trigger incidents_audit after insert or update or delete on public.incidents for each row execute function public.audit_row();
create trigger budget_categories_audit after insert or update or delete on public.budget_categories for each row execute function public.audit_row();
create trigger expenses_audit after insert or update or delete on public.expenses for each row execute function public.audit_row();
create trigger documents_audit after insert or update or delete on public.documents for each row execute function public.audit_row();
create trigger media_files_audit after insert or update or delete on public.media_files for each row execute function public.audit_row();

-- Un membre (non gestionnaire) ne peut modifier que l'avancement de ses tâches.
create or replace function public.protect_task()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'termine' and old.status is distinct from 'termine' then
    new.completed_at := now();
  elsif new.status <> 'termine' then
    new.completed_at := null;
  end if;
  if auth.uid() is null or public.can_manage_task(old) then
    return new;
  end if;
  if new.title is distinct from old.title or new.description is distinct from old.description
     or new.assignee_id is distinct from old.assignee_id or new.commission_id is distinct from old.commission_id
     or new.due_date is distinct from old.due_date or new.priority is distinct from old.priority
     or new.edition_id is distinct from old.edition_id or new.created_by is distinct from old.created_by then
    raise exception 'Vous pouvez seulement modifier l''avancement de cette tâche' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger tasks_protect before update on public.tasks for each row execute function public.protect_task();

create or replace function public.task_completed_on_insert()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'termine' then new.completed_at := coalesce(new.completed_at, now()); end if;
  return new;
end;
$$;
create trigger tasks_completed_insert before insert on public.tasks for each row execute function public.task_completed_on_insert();

create or replace function public.incident_resolved_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'resolu' and (tg_op = 'INSERT' or old.status is distinct from 'resolu') then
    new.resolved_at := now();
  elsif new.status <> 'resolu' then
    new.resolved_at := null;
  end if;
  return new;
end;
$$;
create trigger incidents_resolved before insert or update on public.incidents for each row execute function public.incident_resolved_at();

-- ===========================================================================
-- Notifications automatiques
-- ===========================================================================
create or replace function public.notify(
  p_recipient uuid, p_edition uuid, p_type text, p_title text, p_body text, p_link text, p_dedupe text default null
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  pref public.notification_preferences;
  enabled boolean := true;
begin
  if p_recipient is null then return; end if;
  if not exists (select 1 from public.profiles where id = p_recipient and is_active) then return; end if;
  select * into pref from public.notification_preferences where profile_id = p_recipient;
  if found then
    enabled := case p_type
      when 'task_assigned' then pref.notify_task_assigned
      when 'task_updated' then pref.notify_task_updated
      when 'deadline' then pref.notify_deadline
      when 'overdue' then pref.notify_overdue
      when 'incident' then pref.notify_incident
      when 'program' then pref.notify_program
      when 'announcement' then pref.notify_announcement
      else true end;
  end if;
  if not enabled then return; end if;
  insert into public.notifications (recipient_id, edition_id, type, title, body, link, dedupe_key)
  values (p_recipient, p_edition, p_type, p_title, p_body, p_link, p_dedupe)
  on conflict (recipient_id, dedupe_key) where dedupe_key is not null do nothing;
end;
$$;

create or replace function public.notify_task_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  link text := '/taches?tache=' || new.id;
begin
  if new.assignee_id is not null and new.assignee_id is distinct from actor then
    if tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id then
      perform public.notify(new.assignee_id, new.edition_id, 'task_assigned', 'Nouvelle tâche attribuée', new.title, link);
    elsif new.title is distinct from old.title or new.description is distinct from old.description
       or new.due_date is distinct from old.due_date or new.priority is distinct from old.priority
       or new.status is distinct from old.status or new.is_blocked is distinct from old.is_blocked then
      perform public.notify(new.assignee_id, new.edition_id, 'task_updated', 'Tâche modifiée', new.title, link);
    end if;
  end if;
  -- le créateur est informé quand la tâche est terminée ou bloquée par quelqu'un d'autre
  if tg_op = 'UPDATE' and new.created_by is not null and new.created_by is distinct from actor
     and new.created_by is distinct from new.assignee_id
     and ((new.status = 'termine' and old.status <> 'termine') or (new.is_blocked and not old.is_blocked)) then
    perform public.notify(new.created_by, new.edition_id, 'task_updated',
      case when new.is_blocked and not old.is_blocked then 'Tâche bloquée' else 'Tâche terminée' end, new.title, link);
  end if;
  return new;
end;
$$;
create trigger tasks_notify after insert or update on public.tasks for each row execute function public.notify_task_change();

create or replace function public.notify_incident()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  link text := '/preparatifs?urgence=' || new.id;
begin
  if tg_op = 'INSERT' then
    for r in select id from public.profiles where is_active and role in ('admin', 'direction') and id is distinct from auth.uid() loop
      perform public.notify(r.id, new.edition_id, 'incident', 'Urgence signalée', new.title, link);
    end loop;
  end if;
  if new.assignee_id is not null and new.assignee_id is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.profiles where id = new.assignee_id and role in ('admin', 'direction')) then
    perform public.notify(new.assignee_id, new.edition_id, 'incident', 'Urgence qui vous est attribuée', new.title, link);
  end if;
  return new;
end;
$$;
create trigger incidents_notify after insert or update on public.incidents for each row execute function public.notify_incident();

create or replace function public.notify_program_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  s public.sessions := coalesce(new, old);
  verb text := case tg_op when 'INSERT' then 'ajoutée' when 'DELETE' then 'supprimée' else 'modifiée' end;
begin
  if tg_op = 'UPDATE' and new.title is not distinct from old.title and new.starts_at is not distinct from old.starts_at
     and new.ends_at is not distinct from old.ends_at and new.room_id is not distinct from old.room_id
     and new.status is not distinct from old.status then
    return null;
  end if;
  for r in select id from public.profiles where is_active and role <> 'finance' and id is distinct from auth.uid() loop
    perform public.notify(r.id, s.edition_id, 'program', 'Programme : séance ' || verb, s.title, '/programme',
      'program:' || s.id || ':' || to_char(now(), 'YYYYMMDDHH24MI'));
  end loop;
  return null;
end;
$$;
create trigger sessions_notify after insert or update or delete on public.sessions for each row execute function public.notify_program_change();

create or replace function public.notify_announcement()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  for r in select id from public.profiles where is_active and id is distinct from new.created_by loop
    perform public.notify(r.id, new.edition_id, 'announcement', new.title, new.body, '/notifications');
  end loop;
  return null;
end;
$$;
create trigger announcements_notify after insert on public.announcements for each row execute function public.notify_announcement();

-- Rappels quotidiens : échéances proches et tâches en retard (une seule fois par jour et par tâche).
create or replace function public.send_task_reminders()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  n integer := 0;
  today date := (now() at time zone 'GMT')::date;
begin
  for r in
    select t.id, t.title, t.edition_id, t.assignee_id, t.due_date, coalesce(p.reminder_days, 2) as days
    from public.tasks t
    join public.editions e on e.id = t.edition_id and e.status <> 'archived'
    left join public.notification_preferences p on p.profile_id = t.assignee_id
    where t.assignee_id is not null and t.due_date is not null and t.status not in ('termine', 'annule')
  loop
    if r.due_date < today then
      perform public.notify(r.assignee_id, r.edition_id, 'overdue', 'Tâche en retard',
        r.title || ' (échéance dépassée de ' || (today - r.due_date) || ' j)', '/taches?tache=' || r.id,
        'overdue:' || r.id || ':' || today);
      n := n + 1;
    elsif r.due_date - today <= r.days then
      perform public.notify(r.assignee_id, r.edition_id, 'deadline', 'Échéance proche',
        r.title || case when r.due_date = today then ' (aujourd''hui)' else ' (dans ' || (r.due_date - today) || ' j)' end,
        '/taches?tache=' || r.id, 'deadline:' || r.id || ':' || today);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

-- ===========================================================================
-- Row Level Security
-- ===========================================================================
alter table public.guests enable row level security;
alter table public.guest_companions enable row level security;
alter table public.protocol_profiles enable row level security;
alter table public.delegation_members enable row level security;
alter table public.speakers enable row level security;
alter table public.speaker_documents enable row level security;
alter table public.rooms enable row level security;
alter table public.sessions enable row level security;
alter table public.session_speakers enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_attachments enable row level security;
alter table public.incidents enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.announcements enable row level security;
alter table public.budget_categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_receipts enable row level security;
alter table public.media_folders enable row level security;
alter table public.media_files enable row level security;
alter table public.documents enable row level security;

-- Invités : tous sauf Finance en lecture ; Admin, Direction, Protocole en écriture ; suppression Admin et Protocole.
create policy guests_select on public.guests for select to authenticated
  using (public.is_active_user() and not public.has_role_in(array['finance']));
create policy guests_insert on public.guests for insert to authenticated
  with check (public.has_role_in(array['admin', 'direction', 'protocol']) and public.edition_is_writable(edition_id));
create policy guests_update on public.guests for update to authenticated
  using (public.has_role_in(array['admin', 'direction', 'protocol']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'direction', 'protocol']) and public.edition_is_writable(edition_id));
create policy guests_delete on public.guests for delete to authenticated
  using (public.has_role_in(array['admin', 'protocol']) and public.edition_is_writable(edition_id));

create policy guest_companions_select on public.guest_companions for select to authenticated
  using (exists (select 1 from public.guests g where g.id = guest_id) );
create policy guest_companions_write on public.guest_companions for all to authenticated
  using (public.has_role_in(array['admin', 'direction', 'protocol'])
         and public.edition_is_writable((select g.edition_id from public.guests g where g.id = guest_id)))
  with check (public.has_role_in(array['admin', 'direction', 'protocol'])
              and public.edition_is_writable((select g.edition_id from public.guests g where g.id = guest_id)));

-- Protocole : Admin, Direction, Protocole en lecture ; Admin et Protocole en écriture.
create policy protocol_select on public.protocol_profiles for select to authenticated
  using (public.has_role_in(array['admin', 'direction', 'protocol']));
create policy protocol_write on public.protocol_profiles for all to authenticated
  using (public.has_role_in(array['admin', 'protocol']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'protocol']) and public.edition_is_writable(edition_id));
create policy delegation_select on public.delegation_members for select to authenticated
  using (public.has_role_in(array['admin', 'direction', 'protocol']));
create policy delegation_write on public.delegation_members for all to authenticated
  using (public.has_role_in(array['admin', 'protocol'])
         and public.edition_is_writable((select p.edition_id from public.protocol_profiles p where p.id = protocol_profile_id)))
  with check (public.has_role_in(array['admin', 'protocol'])
              and public.edition_is_writable((select p.edition_id from public.protocol_profiles p where p.id = protocol_profile_id)));

-- Intervenants : lecture tous ; écriture Admin, Direction, Communication ; suppression Admin.
create policy speakers_select on public.speakers for select to authenticated using (public.is_active_user());
create policy speakers_insert on public.speakers for insert to authenticated
  with check (public.has_role_in(array['admin', 'direction', 'communication']) and public.edition_is_writable(edition_id));
create policy speakers_update on public.speakers for update to authenticated
  using (public.has_role_in(array['admin', 'direction', 'communication']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'direction', 'communication']) and public.edition_is_writable(edition_id));
create policy speakers_delete on public.speakers for delete to authenticated
  using (public.has_role_in(array['admin', 'direction']) and public.edition_is_writable(edition_id));
create policy speaker_documents_select on public.speaker_documents for select to authenticated using (public.is_active_user());
create policy speaker_documents_write on public.speaker_documents for all to authenticated
  using (public.has_role_in(array['admin', 'direction', 'communication'])
         and public.edition_is_writable((select s.edition_id from public.speakers s where s.id = speaker_id)))
  with check (public.has_role_in(array['admin', 'direction', 'communication'])
              and public.edition_is_writable((select s.edition_id from public.speakers s where s.id = speaker_id)));

-- Programme : lecture tous ; écriture Admin et Direction.
create policy rooms_select on public.rooms for select to authenticated using (public.is_active_user());
create policy rooms_write on public.rooms for all to authenticated
  using (public.has_role_in(array['admin', 'direction']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'direction']) and public.edition_is_writable(edition_id));
create policy sessions_select on public.sessions for select to authenticated using (public.is_active_user());
create policy sessions_write on public.sessions for all to authenticated
  using (public.has_role_in(array['admin', 'direction']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'direction']) and public.edition_is_writable(edition_id));
create policy session_speakers_select on public.session_speakers for select to authenticated using (public.is_active_user());
create policy session_speakers_write on public.session_speakers for all to authenticated
  using (public.has_role_in(array['admin', 'direction'])
         and public.edition_is_writable((select s.edition_id from public.sessions s where s.id = session_id)))
  with check (public.has_role_in(array['admin', 'direction'])
              and public.edition_is_writable((select s.edition_id from public.sessions s where s.id = session_id)));

-- Tâches
create policy tasks_select on public.tasks for select to authenticated using (public.can_view_task(tasks));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (
    public.edition_is_writable(edition_id) and public.is_active_user() and (
      public.has_role_in(array['admin', 'direction'])
      or (commission_id is not null and public.is_commission_lead(commission_id))
    )
  );
create policy tasks_update on public.tasks for update to authenticated
  using (public.edition_is_writable(edition_id) and (public.can_manage_task(tasks) or assignee_id = auth.uid()))
  with check (public.edition_is_writable(edition_id) and public.is_active_user());
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.edition_is_writable(edition_id) and public.can_manage_task(tasks));

create policy task_comments_select on public.task_comments for select to authenticated using (public.can_view_task_id(task_id));
create policy task_comments_insert on public.task_comments for insert to authenticated
  with check (author_id = auth.uid() and public.can_view_task_id(task_id) and public.task_edition_writable(task_id));
create policy task_comments_delete on public.task_comments for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

create policy task_attachments_select on public.task_attachments for select to authenticated using (public.can_view_task_id(task_id));
create policy task_attachments_insert on public.task_attachments for insert to authenticated
  with check (created_by = auth.uid() and public.can_view_task_id(task_id) and public.task_edition_writable(task_id));
create policy task_attachments_delete on public.task_attachments for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- Urgences : tout utilisateur actif peut signaler ; visibles par Admin/Direction, le déclarant et le responsable.
create policy incidents_select on public.incidents for select to authenticated
  using (public.is_active_user() and (
    public.has_role_in(array['admin', 'direction']) or reported_by = auth.uid() or assignee_id = auth.uid()
    or (commission_id is not null and public.is_commission_lead(commission_id))));
create policy incidents_insert on public.incidents for insert to authenticated
  with check (public.is_active_user() and reported_by = auth.uid() and public.edition_is_writable(edition_id));
create policy incidents_update on public.incidents for update to authenticated
  using (public.edition_is_writable(edition_id) and (public.has_role_in(array['admin', 'direction']) or assignee_id = auth.uid()))
  with check (public.edition_is_writable(edition_id) and public.is_active_user());
create policy incidents_delete on public.incidents for delete to authenticated
  using (public.has_role_in(array['admin', 'direction']));

-- Notifications : chacun ne voit que les siennes.
create policy notifications_select on public.notifications for select to authenticated using (recipient_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (recipient_id = auth.uid());
create policy notification_preferences_all on public.notification_preferences for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy announcements_select on public.announcements for select to authenticated using (public.is_active_user());
create policy announcements_insert on public.announcements for insert to authenticated
  with check (public.has_role_in(array['admin', 'direction']) and created_by = auth.uid());
create policy announcements_delete on public.announcements for delete to authenticated
  using (public.has_role_in(array['admin', 'direction']));

-- Budget : Admin, Direction, Finance en lecture ; Admin et Finance en écriture.
create policy budget_categories_select on public.budget_categories for select to authenticated
  using (public.has_role_in(array['admin', 'direction', 'finance']));
create policy budget_categories_write on public.budget_categories for all to authenticated
  using (public.has_role_in(array['admin', 'finance']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'finance']) and public.edition_is_writable(edition_id));
create policy suppliers_select on public.suppliers for select to authenticated
  using (public.has_role_in(array['admin', 'direction', 'finance']));
create policy suppliers_write on public.suppliers for all to authenticated
  using (public.has_role_in(array['admin', 'finance']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'finance']) and public.edition_is_writable(edition_id));
create policy expenses_select on public.expenses for select to authenticated
  using (public.has_role_in(array['admin', 'direction', 'finance']));
create policy expenses_write on public.expenses for all to authenticated
  using (public.has_role_in(array['admin', 'finance']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'finance']) and public.edition_is_writable(edition_id));
create policy expense_receipts_select on public.expense_receipts for select to authenticated
  using (public.has_role_in(array['admin', 'direction', 'finance']));
create policy expense_receipts_write on public.expense_receipts for all to authenticated
  using (public.has_role_in(array['admin', 'finance'])
         and public.edition_is_writable((select e.edition_id from public.expenses e where e.id = expense_id)))
  with check (public.has_role_in(array['admin', 'finance'])
              and public.edition_is_writable((select e.edition_id from public.expenses e where e.id = expense_id)));

-- Médiathèque
create policy media_folders_select on public.media_folders for select to authenticated
  using (public.is_active_user() and not public.has_role_in(array['finance']));
create policy media_folders_write on public.media_folders for all to authenticated
  using (public.has_role_in(array['admin', 'communication']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'communication']) and public.edition_is_writable(edition_id));
create policy media_files_select on public.media_files for select to authenticated using (public.can_view_media(visibility));
create policy media_files_write on public.media_files for all to authenticated
  using (public.has_role_in(array['admin', 'communication']) and public.edition_is_writable(edition_id))
  with check (public.has_role_in(array['admin', 'communication']) and public.edition_is_writable(edition_id));

-- Documents
create policy documents_select on public.documents for select to authenticated using (public.can_view_document(confidentiality, type));
create policy documents_insert on public.documents for insert to authenticated
  with check (public.can_edit_document(type) and public.edition_is_writable(edition_id));
create policy documents_update on public.documents for update to authenticated
  using (public.can_edit_document(type) and public.edition_is_writable(edition_id))
  with check (public.can_edit_document(type) and public.edition_is_writable(edition_id));
create policy documents_delete on public.documents for delete to authenticated
  using (public.has_role_in(array['admin', 'direction']) and public.edition_is_writable(edition_id));

-- ===========================================================================
-- Stockage (compartiments privés)
-- ===========================================================================
insert into storage.buckets (id, name, public, file_size_limit) values
  ('photos', 'photos', false, 10485760),
  ('attachments', 'attachments', false, 52428800),
  ('media', 'media', false, 52428800),
  ('documents', 'documents', false, 52428800),
  ('receipts', 'receipts', false, 20971520)
on conflict (id) do nothing;

-- Le premier segment du chemin est toujours l'identifiant de l'édition.
create or replace function public.path_edition_writable(path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f-]{36}$'
    then public.edition_is_writable(split_part(path, '/', 1)::uuid) else false end
$$;

create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_active_user());
create policy photos_write on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.has_role_in(array['admin', 'direction', 'protocol', 'communication']) and public.path_edition_writable(name));
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.has_role_in(array['admin', 'direction', 'protocol', 'communication']));

create policy attachments_read on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and public.is_active_user() and (
    exists (select 1 from public.task_attachments a where a.file_path = name and public.can_view_task_id(a.task_id))
    or exists (select 1 from public.speaker_documents d where d.file_path = name)
    or owner_id = auth.uid()::text));
create policy attachments_write on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and public.is_active_user() and public.path_edition_writable(name));
create policy attachments_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (owner_id = auth.uid()::text or public.has_role_in(array['admin', 'direction', 'communication'])));

create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (
    exists (select 1 from public.media_files m where m.file_path = name and public.can_view_media(m.visibility))
    or (owner_id = auth.uid()::text and public.is_active_user())));
create policy media_write on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.has_role_in(array['admin', 'communication']) and public.path_edition_writable(name));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.has_role_in(array['admin', 'communication']));

create policy documents_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (
    exists (select 1 from public.documents d where d.file_path = name and public.can_view_document(d.confidentiality, d.type))
    or (owner_id = auth.uid()::text and public.is_active_user())));
create policy documents_write on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.has_role_in(array['admin', 'direction', 'protocol', 'finance']) and public.path_edition_writable(name));
create policy documents_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.has_role_in(array['admin', 'direction']));

create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.has_role_in(array['admin', 'direction', 'finance']));
create policy receipts_write on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.has_role_in(array['admin', 'finance']) and public.path_edition_writable(name));
create policy receipts_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.has_role_in(array['admin', 'finance']));

-- ===========================================================================
-- Droits
-- ===========================================================================
do $$
declare t text;
begin
  foreach t in array array['guests', 'guest_companions', 'protocol_profiles', 'delegation_members', 'speakers',
    'speaker_documents', 'rooms', 'sessions', 'session_speakers', 'tasks', 'task_comments', 'task_attachments',
    'incidents', 'notifications', 'notification_preferences', 'announcements', 'budget_categories', 'suppliers',
    'expenses', 'expense_receipts', 'media_folders', 'media_files', 'documents']
  loop
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

revoke execute on function public.notify(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.send_task_reminders() from public, anon, authenticated;
revoke execute on function public.notify_task_change(), public.notify_incident(), public.notify_program_change(),
  public.notify_announcement(), public.protect_task(), public.task_completed_on_insert(), public.incident_resolved_at()
  from public, anon, authenticated;

-- ===========================================================================
-- Rappels planifiés (tous les jours à 07:05 GMT)
-- ===========================================================================
create extension if not exists pg_cron;
select cron.schedule('filfos-task-reminders', '5 7 * * *', 'select public.send_task_reminders()');
