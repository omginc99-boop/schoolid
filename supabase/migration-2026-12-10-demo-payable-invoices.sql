-- ===========================================================================
-- Demo data: give every demo guardian something to pay
--
-- The seed hands out payments with random() < 0.5, so which children are
-- fully paid changes every reseed. It happened to leave parent1's two
-- children both settled, which means the demo shows a fees page with no
-- "Pay now" button on it -- the one thing a school is there to look at.
--
-- This makes the spread deterministic instead of random: for every guardian,
-- their alphabetically-first child is left owing, so each demo parent account
-- has a payable invoice, and their other children keep whatever the seed gave
-- them so the page still shows a realistic mix of paid, partial and owing.
--
-- Demo school only. Identifiable by the fixed demo school id below and by the
-- DEMO- payment references this leaves behind.
-- ===========================================================================

begin;

do $$
begin
  if to_regclass('public.payments') is null
     or to_regclass('public.invoices') is null
     or to_regclass('public.guardians') is null then
    raise exception
      'WRONG PROJECT. This migration belongs to SchoolID (project kyyuogrmzxtdrknfqebd). Switch project and run it again.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Pick one child per guardian -- the same one every time it runs.
-- ---------------------------------------------------------------------------
create temporary table demo_owing_students on commit drop as
select distinct on (g.parent_profile_id) g.student_profile_id
from guardians g
join profiles p on p.id = g.student_profile_id
where g.school_id = '10000000-0000-4000-8000-000000000001'
order by g.parent_profile_id, p.full_name, g.student_profile_id;

-- ---------------------------------------------------------------------------
-- 2. Clear their payments.
--
--    Deleting is right here: these are seeded fictions, not a real ledger. In
--    a live school a payment is never deleted, it is reversed -- which is why
--    the app itself has no delete path and no RLS policy permitting one.
-- ---------------------------------------------------------------------------
delete from payments pay
using invoices i
where pay.invoice_id = i.id
  and i.school_id = '10000000-0000-4000-8000-000000000001'
  and i.student_profile_id in (select student_profile_id from demo_owing_students);

-- ---------------------------------------------------------------------------
-- 3. Put the invoices back to owing.
--
--    The trigger fires on payment insert/update, not on delete, so the
--    statuses have to be recomputed here. Spread the due dates so the demo
--    shows both a bill due soon and one already overdue.
-- ---------------------------------------------------------------------------
with numbered as (
  select i.id, row_number() over (order by i.number) as rn
  from invoices i
  where i.school_id = '10000000-0000-4000-8000-000000000001'
    and i.student_profile_id in (select student_profile_id from demo_owing_students)
)
update invoices i
set due_on = case when n.rn % 3 = 0 then current_date - 5 else current_date + 12 end,
    status = case when n.rn % 3 = 0 then 'overdue'::invoice_status else 'sent'::invoice_status end
from numbered n
where i.id = n.id
  and i.status <> 'void';

-- ---------------------------------------------------------------------------
-- 4. Recompute every other demo invoice from its confirmed payments, so the
--    seed's randomly-assigned statuses agree with the money actually on the
--    row. Cheap to do and it means the demo can't show "Paid" over a balance.
-- ---------------------------------------------------------------------------
with totals as (
  select i.id, i.total, i.due_on,
         coalesce((
           select sum(p.amount) from payments p
           where p.invoice_id = i.id and p.status = 'confirmed'
         ), 0) as paid
  from invoices i
  where i.school_id = '10000000-0000-4000-8000-000000000001'
    and i.status <> 'void'
)
update invoices i
set status = case
      when t.paid >= t.total      then 'paid'::invoice_status
      when t.paid > 0             then 'partial'::invoice_status
      when t.due_on < current_date then 'overdue'::invoice_status
      else 'sent'::invoice_status
    end
from totals t
where i.id = t.id;

commit;

-- Check -- every demo guardian should now have at least one owing invoice:
--   select p.full_name as parent, count(*) filter (where i.status in ('sent','overdue','partial')) as owing
--   from guardians g
--   join profiles p on p.id = g.parent_profile_id
--   join invoices i on i.student_profile_id = g.student_profile_id
--   where g.school_id = '10000000-0000-4000-8000-000000000001'
--   group by p.full_name order by owing;
