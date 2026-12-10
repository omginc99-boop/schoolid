-- ===========================================================================
-- Per-school online payment switch
--
-- Needed before live Paystack keys exist. Demo Academy carries fictional
-- invoices for fictional students, and with a live key any visitor to the
-- demo could put a real card through one. That is a real charge against a
-- pretend school, refunded by hand, and it would be our fault rather than
-- theirs.
--
-- Real schools default to enabled: they registered in order to use this.
-- The demo is switched off explicitly, by id.
-- ===========================================================================

begin;

do $$
begin
  if to_regclass('public.schools') is null or to_regclass('public.invoices') is null then
    raise exception
      'WRONG PROJECT. This migration belongs to SchoolID (project kyyuogrmzxtdrknfqebd). Switch project and run it again.';
  end if;
end $$;

alter table schools
  add column if not exists payments_enabled boolean not null default true;

comment on column schools.payments_enabled is
  'Whether this school may take online card payments. Off for demo and training tenants so live keys cannot charge a real card against fictional invoices.';

-- The demo tenant, by its fixed seed id.
update schools
set payments_enabled = false
where id = '10000000-0000-4000-8000-000000000001';

-- Any other tenant whose name marks it as a demo or test tenant. Deliberately
-- narrow: it matches the word, not any name containing those letters.
update schools
set payments_enabled = false
where payments_enabled
  and (
    name ~* '(^|[^a-z])(demo|sandbox|training|test)([^a-z]|$)'
    or slug ~* '(^|[-_])(demo|sandbox|training|test)([-_]|$)'
  );

commit;

-- Check -- confirm the demo cannot take money and real schools still can:
--   select name, slug, payments_enabled from schools order by payments_enabled, name;
