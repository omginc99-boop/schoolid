-- Online fee payments: provider checkout, server-verified confirmation,
-- idempotent callbacks and numbered receipts.
--
-- The fee data model (fee_structures, invoices, invoice_items, payments) and
-- its RLS already existed and already scoped guardians to their own children
-- via my_child_profile_ids(). Nothing there is replaced. What was missing was
-- any notion of a payment that has been STARTED but not yet confirmed, which
-- is the whole of online checkout.
--
-- Run once. Safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- 0. Are we even in the right database?
--
--    Every Agodi product has its own Supabase project and the SQL editor
--    remembers whichever one you opened last. Running this against the wrong
--    project otherwise fails with a bare "relation ... does not exist", which
--    reads like a broken script rather than a wrong tab.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.payments') is null
     or to_regclass('public.invoices') is null
     or to_regclass('public.schools') is null then
    raise exception
      'WRONG PROJECT. This migration belongs to SchoolID (project kyyuogrmzxtdrknfqebd). The current database has no payments/invoices/schools tables, so you are in a different Agodi project. Switch project and run it again.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Payment lifecycle
-- ---------------------------------------------------------------------------
do $$ begin
  create type payment_status as enum ('pending', 'confirmed', 'failed', 'refunded');
exception when duplicate_object then null;
end $$;

-- Existing rows are offline payments a bursar keyed in by hand, so the
-- 'confirmed' default is right for them.
alter table payments
  add column if not exists status              payment_status not null default 'confirmed',
  add column if not exists currency            text,
  add column if not exists provider            text,
  add column if not exists provider_reference  text,
  add column if not exists provider_fee        numeric,
  add column if not exists receipt_number      text,
  add column if not exists initiated_by        uuid references profiles(id) on delete set null,
  add column if not exists confirmed_at        timestamptz,
  add column if not exists failure_reason      text,
  add column if not exists reverses_payment_id uuid references payments(id) on delete set null;

-- A provider can call a webhook many times for one transaction, and the
-- shopper can also hit the return URL. Both paths converge here, so the
-- reference is what stops a double credit.
create unique index if not exists payments_provider_reference_key
  on payments (provider, provider_reference)
  where provider_reference is not null;

create unique index if not exists payments_receipt_number_key
  on payments (school_id, receipt_number)
  where receipt_number is not null;

create index if not exists payments_status_idx on payments (school_id, status);

-- ---------------------------------------------------------------------------
-- 2. Only confirmed money moves an invoice.
--
--    The old trigger summed EVERY payment row and fired only on insert. With
--    pending rows in the table that would mark an invoice paid the moment a
--    parent opened the checkout page, before any money arrived. It now counts
--    confirmed rows only, and fires on update too so confirming a pending row
--    settles the invoice -- and so a refund puts it back.
-- ---------------------------------------------------------------------------
create or replace function public.apply_payment()
returns trigger language plpgsql security definer set search_path = public as $$
declare paid numeric; inv invoices%rowtype;
begin
  select * into inv from invoices where id = new.invoice_id;
  if not found then return new; end if;

  select coalesce(sum(amount), 0) into paid
    from payments
   where invoice_id = new.invoice_id and status = 'confirmed';

  update invoices set status = case
      when inv.status = 'void' then inv.status
      when paid >= inv.total   then 'paid'::invoice_status
      when paid > 0            then 'partial'::invoice_status
      when inv.due_on < current_date then 'overdue'::invoice_status
      else 'sent'::invoice_status
    end
  where id = new.invoice_id;

  return new;
end $$;

drop trigger if exists payments_apply on payments;
create trigger payments_apply
  after insert or update of status, amount on payments
  for each row execute function public.apply_payment();

-- ---------------------------------------------------------------------------
-- 3. Receipt numbers. Per school, gapless, allocated atomically so two
--    parents paying in the same second cannot collide.
-- ---------------------------------------------------------------------------
create table if not exists receipt_counters (
  school_id  uuid primary key references schools(id) on delete cascade,
  next_value bigint not null default 1
);
alter table receipt_counters enable row level security;
-- No policy: only the service role (the payment webhook) ever touches it.

create or replace function public.next_receipt_number(sid uuid)
returns text language plpgsql security definer set search_path = public as $$
declare n bigint;
begin
  insert into receipt_counters as rc (school_id, next_value)
       values (sid, 1)
  on conflict (school_id) do update set next_value = rc.next_value + 1
    returning rc.next_value into n;
  return 'RCT-' || to_char(current_date, 'YYYY') || '-' || lpad(n::text, 5, '0');
end $$;

-- ---------------------------------------------------------------------------
-- 4. School-level payment settings.
-- ---------------------------------------------------------------------------
alter table schools
  add column if not exists allow_partial_payments     boolean not null default true,
  add column if not exists pass_payment_fee_to_payer  boolean not null default false,
  add column if not exists min_partial_payment        numeric not null default 0;

commit;

-- Check:
--   select status, count(*) from payments group by status;
--   select allow_partial_payments, pass_payment_fee_to_payer from schools;
