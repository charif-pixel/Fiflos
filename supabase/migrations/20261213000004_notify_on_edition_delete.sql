-- Correctif : la suppression d'une édition supprime en cascade ses sessions, ce qui déclenchait
-- une notification « programme modifié » rattachée à une édition déjà supprimée (violation de clé).
create or replace function public.notify(
  p_recipient uuid, p_edition uuid, p_type text, p_title text, p_body text, p_link text, p_dedupe text default null
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  pref public.notification_preferences;
  enabled boolean := true;
begin
  if p_recipient is null then return; end if;
  if p_edition is not null and not exists (select 1 from public.editions where id = p_edition) then return; end if;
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
