-- Demo-data fixes found while testing the gradebook and report cards, 2026-12-07.
-- Touches ONLY the Demo Academy school (10000000-0000-4000-8000-000000000001).
-- No schema changes, no policy changes, no effect on any real school's data.
--
-- Two bugs:
--   1. The demo academic calendar had fixed dates (Third Term ended 2026-07-17)
--      while attendance is seeded relative to today, so report cards reported
--      "no attendance recorded" for every pupil.
--   2. Every exam result was the identical score, because seed.sql drew the
--      mark in a `cross join lateral (select random())` that the planner
--      hoisted out of the loop and evaluated once.

begin;

-- ---------------------------------------------------------------------------
-- 1. Re-anchor the demo calendar on today, so the "current" term really is
--    current and the seeded attendance, exam and invoices fall inside it.
-- ---------------------------------------------------------------------------
update academic_years set
  starts_on = current_date - 300,
  ends_on   = current_date + 45,
  name      = to_char(current_date - 300, 'YYYY') || '/' || to_char(current_date + 45, 'YYYY')
where id = '40000000-0000-4000-8000-000000000000';

update academic_years set
  starts_on = current_date + 100,
  ends_on   = current_date + 400,
  name      = to_char(current_date + 100, 'YYYY') || '/' || to_char(current_date + 465, 'YYYY')
where id = '40000000-0000-4000-8000-000000000001';

update terms set starts_on = current_date - 295, ends_on = current_date - 195, is_current = false
where id = '41000000-0000-4000-8000-000000000001';

update terms set starts_on = current_date - 160, ends_on = current_date - 70, is_current = false
where id = '41000000-0000-4000-8000-000000000002';

update terms set starts_on = current_date - 42, ends_on = current_date + 42, is_current = true
where id = '41000000-0000-4000-8000-000000000003';

-- Keep the mid-term exam inside its term.
update exams set starts_on = current_date - 10, ends_on = current_date - 6
where id = '71000000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- 2. Give each pupil a distinct mark.
--    Only rows still carrying the duplicated 54 are rewritten, so any mark a
--    teacher has actually entered through the gradebook is left alone.
--    Bands must match GRADE_BANDS in lib/grading.ts.
-- ---------------------------------------------------------------------------
with redraw as (
  select id, round(42 + random() * 56) as score
  from exam_results
  where school_id = '10000000-0000-4000-8000-000000000001'
    and score = 54
)
update exam_results er set
  score        = r.score,
  grade_letter = case when r.score >= 75 then 'A' when r.score >= 65 then 'B'
                      when r.score >= 55 then 'C' when r.score >= 45 then 'D'
                      when r.score >= 40 then 'E' else 'F' end,
  remark       = case when r.score >= 75 then 'Excellent'
                      when r.score >= 65 then 'Very good'
                      when r.score >= 55 then 'Good'
                      when r.score >= 45 then 'Fair — needs improvement'
                      when r.score >= 40 then 'Weak — needs support'
                      else 'Did not meet the standard' end
from redraw r
where er.id = r.id;

commit;

-- ---------------------------------------------------------------------------
-- Separate, optional cleanup: the rows my lead-capture smoke test left behind.
-- Look at them FIRST, then delete only what you recognise as mine:
--   select id, school_name, contact_name, email, country, created_at
--     from demo_requests order by created_at desc limit 20;
--   delete from demo_requests where id in ('<paste the test ids>');
-- ---------------------------------------------------------------------------

-- Sanity check (run separately, read-only):
--   select name, starts_on, ends_on, is_current from terms
--    where school_id = '10000000-0000-4000-8000-000000000001' order by starts_on;
--   select count(*) rows, count(distinct score) distinct_scores,
--          min(score) lo, max(score) hi
--     from exam_results where school_id = '10000000-0000-4000-8000-000000000001';
