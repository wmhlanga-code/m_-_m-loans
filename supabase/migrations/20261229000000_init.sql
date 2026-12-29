-- M&M Loans: schema, row level security and integrity rules.
--
-- Access model (no login)
--   * The app has no login screen. Only the app's server talks to the
--     database, using the Supabase SECRET key (service_role), which is never
--     sent to the browser.
--   * Row Level Security is ON for every table with NO policies, and the
--     public roles (anon, authenticated) have no grants. So the public
--     (publishable/anon) key can read or change nothing, even if it leaks.
--
-- Conventions
--   * Money is stored as integer cents (bigint). Never floats.
--   * Interest rates are stored as basis points (integer): 4000 = 40.00%.
--   * Loan status (paid / unpaid / overdue) is NOT stored. The app calculates it.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Flat, one-time interest in cents, rounded half up to the nearest cent.
-- Must match interestCents() in src/lib/loans.ts.
create or replace function public.loan_interest_cents(p_principal_cents bigint, p_rate_bp integer)
returns bigint
language sql
immutable
strict
set search_path = ''
as $$
  select (p_principal_cents * p_rate_bp + 5000) / 10000;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- A single row of app settings.
create table public.settings (
  id boolean primary key default true check (id),
  default_rate_bp integer not null default 4000 check (default_rate_bp between 0 and 100000),
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (true);

create table public.borrowers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text check (phone is null or char_length(phone) <= 40),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.loans (
  id uuid primary key default gen_random_uuid(),
  -- a borrower with loans cannot be deleted
  borrower_id uuid not null references public.borrowers (id) on delete restrict,
  principal_cents bigint not null check (principal_cents > 0 and principal_cents <= 1000000000),
  interest_rate_bp integer not null check (interest_rate_bp between 0 and 100000),
  date_lent date not null,
  due_date date not null,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date >= date_lent)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans (id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  paid_on date not null,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create table public.due_date_changes (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans (id) on delete cascade,
  old_date date not null,
  new_date date not null,
  reason text check (reason is null or char_length(reason) <= 500),
  changed_at timestamptz not null default now()
);

create index borrowers_name_idx on public.borrowers (name);
create index loans_due_idx on public.loans (due_date);
create index loans_borrower_idx on public.loans (borrower_id);
create index payments_loan_idx on public.payments (loan_id);
create index due_date_changes_loan_idx on public.due_date_changes (loan_id);

create trigger borrowers_updated_at before update on public.borrowers
  for each row execute function public.set_updated_at();
create trigger loans_updated_at before update on public.loans
  for each row execute function public.set_updated_at();
create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Integrity rules (enforced in the database as well as the app)
-- ---------------------------------------------------------------------------

-- Reject any payment that would take the total paid above the total due.
-- Locks the loan row so two payments at once cannot both slip through.
create or replace function public.enforce_payment_within_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_total_due bigint;
  v_paid bigint;
begin
  select l.principal_cents + public.loan_interest_cents(l.principal_cents, l.interest_rate_bp)
    into v_total_due
    from public.loans l
   where l.id = new.loan_id
     for update;

  if v_total_due is null then
    raise exception 'Loan not found' using errcode = 'P0002';
  end if;

  select coalesce(sum(p.amount_cents), 0)
    into v_paid
    from public.payments p
   where p.loan_id = new.loan_id
     and p.id <> new.id;

  if v_paid + new.amount_cents > v_total_due then
    raise exception 'PAYMENT_EXCEEDS_BALANCE' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger payments_within_balance
  before insert or update on public.payments
  for each row execute function public.enforce_payment_within_balance();

-- When a loan is edited: never let the total due drop below what has already
-- been paid, and log every due date change in due_date_changes.
create or replace function public.on_loan_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_paid bigint;
  v_reason text;
begin
  if new.principal_cents <> old.principal_cents or new.interest_rate_bp <> old.interest_rate_bp then
    select coalesce(sum(p.amount_cents), 0) into v_paid
      from public.payments p where p.loan_id = new.id;
    if new.principal_cents + public.loan_interest_cents(new.principal_cents, new.interest_rate_bp) < v_paid then
      raise exception 'TOTAL_BELOW_PAID' using errcode = 'P0001';
    end if;
  end if;

  if new.due_date <> old.due_date then
    v_reason := nullif(btrim(coalesce(current_setting('app.due_date_reason', true), '')), '');
    insert into public.due_date_changes (loan_id, old_date, new_date, reason)
    values (new.id, old.due_date, new.due_date, v_reason);
  end if;

  return new;
end;
$$;

create trigger loans_on_update
  before update on public.loans
  for each row execute function public.on_loan_update();

-- Due date history is append-only.
create or replace function public.prevent_history_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Due date history cannot be edited' using errcode = 'P0001';
end;
$$;

create trigger due_date_changes_append_only
  before update on public.due_date_changes
  for each row execute function public.prevent_history_edit();

-- Change a loan's due date with a reason, in one transaction.
create or replace function public.change_due_date(p_loan_id uuid, p_new_date date, p_reason text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform set_config('app.due_date_reason', coalesce(p_reason, ''), true);
  update public.loans set due_date = p_new_date where id = p_loan_id;
  if not found then
    raise exception 'Loan not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Edit a loan in one transaction; a due date change is logged with p_reason.
create or replace function public.update_loan(
  p_loan_id uuid,
  p_borrower_id uuid,
  p_principal_cents bigint,
  p_interest_rate_bp integer,
  p_date_lent date,
  p_due_date date,
  p_notes text,
  p_reason text
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform set_config('app.due_date_reason', coalesce(p_reason, ''), true);
  update public.loans
     set borrower_id = p_borrower_id,
         principal_cents = p_principal_cents,
         interest_rate_bp = p_interest_rate_bp,
         date_lent = p_date_lent,
         due_date = p_due_date,
         notes = p_notes
   where id = p_loan_id;
  if not found then
    raise exception 'Loan not found' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Access: RLS on everywhere, no policies, nothing granted to public roles.
-- Only the server (service_role, which bypasses RLS) can use these tables.
-- ---------------------------------------------------------------------------

alter table public.settings enable row level security;
alter table public.borrowers enable row level security;
alter table public.loans enable row level security;
alter table public.payments enable row level security;
alter table public.due_date_changes enable row level security;

revoke all on public.settings, public.borrowers, public.loans, public.payments, public.due_date_changes
  from public, anon, authenticated;

revoke all on function public.loan_interest_cents(bigint, integer) from public, anon, authenticated;
revoke all on function public.change_due_date(uuid, date, text) from public, anon, authenticated;
revoke all on function public.update_loan(uuid, uuid, bigint, integer, date, date, text, text) from public, anon, authenticated;

grant all on public.settings, public.borrowers, public.loans, public.payments, public.due_date_changes to service_role;
grant execute on function public.loan_interest_cents(bigint, integer) to service_role;
grant execute on function public.change_due_date(uuid, date, text) to service_role;
grant execute on function public.update_loan(uuid, uuid, bigint, integer, date, date, text, text) to service_role;
