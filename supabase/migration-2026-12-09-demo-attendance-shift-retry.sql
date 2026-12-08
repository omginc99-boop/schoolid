-- Demo Academy only (10000000-0000-4000-8000-000000000001).
-- Read-only on everything except the demo school's own attendance dates.
-- No deletes, no schema changes, no policy changes.
--
-- Why this is needed: migration-2026-12-08 tried to slide the stale attendance
-- register forward, but it keyed the shift off max(date) across the whole
-- school and then guarded with "only shift if the newest row is at least a
-- week old". A couple of rows already sat on today's date, so max(date) was
-- effectively today, the guard was false, and NOTHING moved. The report card
-- can still only see those two recent rows -- hence "2 of 2 days" against the
-- 13 days the student record shows.
--
-- This version ignores the recent rows entirely and moves only the stale
-- cluster, so there is no guard to misfire.

begin;

-- Move every attendance row older than 60 days forward so the cluster ends
-- about ten days ago. The shift is a whole number of WEEKS, so Monday stays
-- Monday and the register keeps its weekday-only shape. Ten days of clearance
-- keeps the moved rows from colliding with the handful of recent rows, which
-- matters because one row per student per class per day is enforced.
with bounds as (
  select max(date) as newest
  from attendance
  where school_id = '10000000-0000-4000-8000-000000000001'
    and date < current_date - 60
)
update attendance a
set date = a.date + (((((current_date - 10) - b.newest) / 7) * 7) || ' days')::interval
from bounds b
where a.school_id = '10000000-0000-4000-8000-000000000001'
  and a.date < current_date - 60
  and b.newest is not null
  and b.newest < current_date - 10;

commit;

-- --------------------------------------------------------------------------
-- Check. Expect one row per distinct date, all of them inside the current
-- term, and roughly 13-15 school days for the main block.
-- --------------------------------------------------------------------------
select
  (select name       from terms where id = '41000000-0000-4000-8000-000000000003') as term,
  (select starts_on  from terms where id = '41000000-0000-4000-8000-000000000003') as term_starts,
  (select ends_on    from terms where id = '41000000-0000-4000-8000-000000000003') as term_ends,
  min(a.date) as oldest_register,
  max(a.date) as newest_register,
  count(distinct a.date) as school_days,
  count(*) filter (
    where a.date between (select starts_on from terms where id = '41000000-0000-4000-8000-000000000003')
                     and (select ends_on   from terms where id = '41000000-0000-4000-8000-000000000003')
  ) as rows_inside_term,
  count(*) as rows_total
from attendance a
where a.school_id = '10000000-0000-4000-8000-000000000001';
