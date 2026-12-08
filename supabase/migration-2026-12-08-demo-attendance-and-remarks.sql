-- Follow-up to migration-2026-12-07-demo-data-fixes.sql.
-- Demo Academy only (10000000-0000-4000-8000-000000000001). No schema or
-- policy changes.
--
-- Two things the first migration got wrong:
--
--   1. Attendance still reads "nothing recorded" on report cards. Moving the
--      term window was not enough: the attendance rows themselves were seeded
--      months ago and sit before the new window. They have to move too.
--
--   2. The remarks came out as "Fair <mojibake> needs improvement". The first
--      migration contained a literal em dash, and it was mangled on the way to
--      the clipboard. This file is pure ASCII; the em dash is built with
--      chr(8212) so it cannot be corrupted in transit again.

begin;

-- ---------------------------------------------------------------------------
-- 1. Slide the whole attendance history forward so the most recent school day
--    is within the last week.
--
--    The shift is a whole number of WEEKS, so Monday stays Monday and the
--    register keeps its weekday-only shape. Every row moves by the same
--    amount, so the one-row-per-student-per-class-per-day uniqueness still
--    holds and the present/late/absent pattern is preserved exactly.
-- ---------------------------------------------------------------------------
with bounds as (
  select max(date) as newest
  from attendance
  where school_id = '10000000-0000-4000-8000-000000000001'
)
update attendance a
set date = a.date + ((((current_date - b.newest) / 7) * 7) || ' days')::interval
from bounds b
where a.school_id = '10000000-0000-4000-8000-000000000001'
  and b.newest is not null
  and (current_date - b.newest) >= 7;

-- ---------------------------------------------------------------------------
-- 2. Rewrite every grade letter and remark from the score, so the mangled
--    text is gone and nothing disagrees with GRADE_BANDS in lib/grading.ts.
-- ---------------------------------------------------------------------------
update exam_results set
  grade_letter = case when score >= 75 then 'A'
                      when score >= 65 then 'B'
                      when score >= 55 then 'C'
                      when score >= 45 then 'D'
                      when score >= 40 then 'E'
                      else 'F' end,
  remark       = case when score >= 75 then 'Excellent'
                      when score >= 65 then 'Very good'
                      when score >= 55 then 'Good'
                      when score >= 45 then 'Fair ' || chr(8212) || ' needs improvement'
                      when score >= 40 then 'Weak ' || chr(8212) || ' needs support'
                      else 'Did not meet the standard' end
where school_id = '10000000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- 3. Invoices were seeded "due in 14 days" months ago, so the demo showed
--    every family four months overdue. Put them back in the future.
-- ---------------------------------------------------------------------------
update invoices
set due_on = current_date + 14
where school_id = '10000000-0000-4000-8000-000000000001'
  and due_on < current_date;

commit;

-- Check it worked: the first row should cover the last few weeks, and the
-- second should show a spread of marks with clean remark text.
select min(date) as oldest, max(date) as newest, count(*) as rows
  from attendance
 where school_id = '10000000-0000-4000-8000-000000000001';
