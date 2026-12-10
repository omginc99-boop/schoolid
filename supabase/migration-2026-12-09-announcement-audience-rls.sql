-- Make announcement targeting real.
--
-- THE BUG: announcements let staff pick an audience (role chips) and
-- optionally one class, and the feed draws those as badges on every card --
-- but the read policy was just
--
--     using (school_id in (select my_school_ids()))
--
-- so every member of the school could read every announcement. A notice
-- addressed to Principal + School Admin was readable by every pupil and
-- parent, while the card displayed badges implying it was private. Staff had
-- no way to know. The class limit leaked the same way.
--
-- Worse, the write policy was declared `for all`, and policies are OR'd, so
-- its USING clause also granted SELECT to every staff role. Fixing only the
-- read policy would have left that hole open.
--
-- Applies to every school, not just the demo. Run once; safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- Right database? Every Agodi product has its own Supabase project and the SQL
-- editor remembers whichever one you opened last.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.announcements') is null
     or to_regclass('public.enrollments') is null
     or to_regclass('public.class_subjects') is null then
    raise exception
      'WRONG PROJECT. This migration belongs to SchoolID (project kyyuogrmzxtdrknfqebd). Switch project and run it again.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Helpers. Both are security definer, like the existing ones, so a policy can
-- consult profiles/enrollments without tripping RLS recursion.
-- ---------------------------------------------------------------------------

-- Every role I hold in one school (a person can hold more than one, e.g. a
-- teacher who is also a parent at the same school).
create or replace function public.my_roles_in(sid uuid)
returns setof user_role language sql stable security definer set search_path = public as
$$ select role from profiles
    where user_id = auth.uid() and school_id = sid and status = 'active' $$;

-- Every class I have a legitimate connection to: one I am enrolled in, one my
-- child is enrolled in, one I am homeroom teacher of, or one I teach a subject
-- to.
create or replace function public.my_class_ids()
returns setof uuid language sql stable security definer set search_path = public as
$$
  select e.class_id from enrollments e
   where e.student_profile_id in (select public.my_profile_ids())
  union
  select e.class_id from enrollments e
   where e.student_profile_id in (select public.my_child_profile_ids())
  union
  select c.id from classes c
   where c.homeroom_teacher_id in (select public.my_profile_ids())
  union
  select cs.class_id from class_subjects cs
   where cs.teacher_profile_id in (select public.my_profile_ids())
$$;

grant execute on function public.my_roles_in(uuid), public.my_class_ids() to authenticated;

-- ---------------------------------------------------------------------------
-- Read: you see an announcement only if it was actually addressed to you.
-- ---------------------------------------------------------------------------
drop policy if exists announcements_member_read on announcements;
create policy announcements_member_read on announcements for select
using (
  school_id in (select public.my_school_ids())
  and (
    -- Leadership keeps full oversight of what goes out in their school.
    public.has_role(school_id, array['principal','school_admin']::user_role[])
    -- Authors always see their own notices.
    or author_profile_id in (select public.my_profile_ids())
    or (
      -- One of the roles I hold here is in the audience ...
      audience_roles && array(select public.my_roles_in(school_id))
      -- ... and if it is limited to a class, I belong to that class.
      and (class_id is null or class_id in (select public.my_class_ids()))
    )
  )
);

-- ---------------------------------------------------------------------------
-- Write: split off `for all` so it stops granting SELECT. Any staff member can
-- publish, but only the author or leadership can edit or withdraw a notice --
-- a teacher should not be able to delete the principal's emergency alert.
-- ---------------------------------------------------------------------------
drop policy if exists announcements_staff_write on announcements;

-- These three are dropped first too, so a second run cannot fail with
-- "policy already exists". The header claims this is safe to re-run; without
-- these drops it was not.
drop policy if exists announcements_staff_insert on announcements;
drop policy if exists announcements_staff_update on announcements;
drop policy if exists announcements_staff_delete on announcements;

create policy announcements_staff_insert on announcements for insert
  with check (public.is_staff(school_id));

create policy announcements_staff_update on announcements for update
  using (
    author_profile_id in (select public.my_profile_ids())
    or public.has_role(school_id, array['principal','school_admin']::user_role[])
  )
  with check (public.is_staff(school_id));

create policy announcements_staff_delete on announcements for delete
  using (
    author_profile_id in (select public.my_profile_ids())
    or public.has_role(school_id, array['principal','school_admin']::user_role[])
  );

commit;

-- Check: signed in as a parent or pupil, this should now return only the
-- notices addressed to them.
--   select title, audience_roles, class_id from announcements order by published_at desc;
