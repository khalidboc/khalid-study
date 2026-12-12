-- Khalid Study: notification events, reminders and realtime delivery.
-- Apply after migrations 0001-0004 in the Supabase SQL Editor.

alter type public.notification_kind add value if not exists 'task_created';
alter type public.notification_kind add value if not exists 'task_completed';
alter type public.notification_kind add value if not exists 'task_due';
alter type public.notification_kind add value if not exists 'task_overdue';
alter type public.notification_kind add value if not exists 'femi_reply';
alter type public.notification_kind add value if not exists 'exam_reminder';
alter type public.notification_kind add value if not exists 'study_material_ready';

alter table public.notifications
  add column if not exists href text,
  add column if not exists dedupe_key text;

create unique index if not exists notifications_dedupe_key_uidx
  on public.notifications(dedupe_key);

grant insert on public.notifications to authenticated;

drop policy if exists notifications_insert_own on public.notifications;
create policy notifications_insert_own on public.notifications
  for insert to authenticated
  with check (user_id = auth.uid());

-- Create useful in-app events when a task is added or completed.
create or replace function public.notify_task_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications(user_id, kind, title, body, href, dedupe_key)
    values (
      new.user_id, 'task_created', 'New task added',
      'Your task "' || new.title || '" has been added to your study list.',
      '/tasks', 'task-created:' || new.id::text
    )
    on conflict (dedupe_key) do nothing;
  elsif tg_op = 'UPDATE' and new.status = 'done'
        and old.status is distinct from 'done' then
    insert into public.notifications(user_id, kind, title, body, href, dedupe_key)
    values (
      new.user_id, 'task_completed', 'Task completed',
      'Well done! You completed "' || new.title || '". Keep the momentum going.',
      '/tasks', 'task-completed:' || new.id::text
    )
    on conflict (dedupe_key) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_notify_changes on public.tasks;
create trigger tasks_notify_changes
  after insert or update of status on public.tasks
  for each row execute function public.notify_task_changes();

-- Realtime is used by the notification bell and notifications page.
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then
    raise notice 'supabase_realtime publication is not available; enable notifications in the Supabase Dashboard instead.';
end $$;
