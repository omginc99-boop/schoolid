-- Demo requests from the public landing page.
-- Run once in the Supabase SQL editor. Safe to re-run.

create table if not exists demo_requests (
  id             uuid primary key default gen_random_uuid(),
  school_name    text not null,
  contact_name   text not null,
  email          text not null,
  phone          text,
  role           text,
  country        text,
  student_count  text,
  message        text,
  source         text default 'landing',
  status         text not null default 'new'
                   check (status in ('new','contacted','scheduled','won','lost')),
  notes          text,
  created_at     timestamptz not null default now()
);

create index if not exists demo_requests_created_idx on demo_requests (created_at desc);
create index if not exists demo_requests_status_idx on demo_requests (status);

alter table demo_requests enable row level security;

-- Anyone may submit the form (it is a public enquiry form), but nobody
-- anonymous can read anything back — enquiries are only visible to
-- platform staff.
drop policy if exists demo_requests_public_insert on demo_requests;
create policy demo_requests_public_insert on demo_requests
  for insert to anon, authenticated
  with check (
    length(school_name) between 2 and 200
    and length(contact_name) between 2 and 120
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    and coalesce(length(message), 0) <= 2000
  );

drop policy if exists demo_requests_admin_read on demo_requests;
create policy demo_requests_admin_read on demo_requests
  for select using (public.is_super_admin());

drop policy if exists demo_requests_admin_write on demo_requests;
create policy demo_requests_admin_write on demo_requests
  for update using (public.is_super_admin()) with check (public.is_super_admin());
