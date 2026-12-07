-- Gradebook + report cards.
-- Run once in the Supabase SQL editor. Safe to re-run.

-- 1. One result per student per subject per exam, so re-saving a gradebook
--    updates marks instead of piling up duplicates.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'exam_results_unique_entry'
  ) then
    -- Clear any duplicates left from earlier seeding before adding the rule.
    delete from exam_results a using exam_results b
    where a.ctid < b.ctid
      and a.exam_id is not distinct from b.exam_id
      and a.student_profile_id = b.student_profile_id
      and a.subject_id = b.subject_id;

    alter table exam_results
      add constraint exam_results_unique_entry
      unique (exam_id, student_profile_id, subject_id);
  end if;
end $$;

-- 2. Report cards: the narrative wrapper around a term's results.
--    Held back from families until staff publish them.
create table if not exists report_cards (
  id                 uuid primary key default gen_random_uuid(),
  school_id          uuid not null references schools(id) on delete cascade,
  student_profile_id uuid not null references profiles(id) on delete cascade,
  term_id            uuid not null references terms(id) on delete cascade,
  teacher_comment    text,
  principal_comment  text,
  published          boolean not null default false,
  published_at       timestamptz,
  updated_by         uuid references profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (student_profile_id, term_id)
);
create index if not exists report_cards_school_idx on report_cards (school_id, term_id);

alter table report_cards enable row level security;

drop policy if exists super_admin_all on report_cards;
create policy super_admin_all on report_cards for all
  using (public.is_super_admin()) with check (public.is_super_admin());

-- Staff see every report card in their school; families only see published
-- ones, and only for their own children.
drop policy if exists report_cards_scoped_read on report_cards;
create policy report_cards_scoped_read on report_cards for select
  using (
    public.is_staff(school_id)
    or (published and (
      student_profile_id in (select public.my_profile_ids())
      or student_profile_id in (select public.my_child_profile_ids())
    ))
  );

drop policy if exists report_cards_staff_write on report_cards;
create policy report_cards_staff_write on report_cards for all
  using (public.has_role(school_id, array['teacher','school_admin','principal','registrar']::user_role[]))
  with check (public.has_role(school_id, array['teacher','school_admin','principal','registrar']::user_role[]));
