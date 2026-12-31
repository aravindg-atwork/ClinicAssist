-- ClinicAssist database. Applied once by `ClinicAssist.Api migrate`; later changes go in a new numbered file.
-- "org" is the clinic business that signs up and pays. It has one or more branches.
-- Every clinic record carries org_id. Row-level security uses it, and so do the foreign keys,
-- so a record can never point at another clinic's record.
-- IDs are UUIDv7 made by the app or the phone, which lets records be created offline.

create schema app;

-- ---------- who is asking (set by the API at the start of each transaction) ----------
create function app.org() returns uuid language sql stable as $$ select nullif(current_setting('app.org_id', true), '')::uuid $$;
create function app.usr() returns uuid language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

-- ---------- accounts: one login, several clinics ----------
create table users (
  id uuid primary key, email text not null, phone text, name text not null, password_hash text not null,
  email_verified_at timestamptz, two_factor_secret text, failed_count int not null default 0, locked_until timestamptz,
  created_at timestamptz not null default now(), disabled_at timestamptz
);
create unique index users_email on users (lower(email));
create table sessions (
  id uuid primary key, user_id uuid not null references users on delete cascade, device_name text not null, push_token text,
  refresh_hash text not null unique, previous_hash text, rotated_at timestamptz not null default now(), expires_at timestamptz not null, revoked_at timestamptz, created_at timestamptz not null default now()
);
create index on sessions (user_id);
create index on sessions (previous_hash);
-- Six-digit codes sent by email, to prove an address or reset a password.
create table email_codes (
  id uuid primary key, user_id uuid not null references users on delete cascade, purpose text not null check (purpose in ('verify','reset')), code_hash text not null,
  attempts int not null default 0, expires_at timestamptz not null, used_at timestamptz, created_at timestamptz not null default now()
);
create index on email_codes (user_id, purpose, created_at desc);

-- ---------- plans and subscriptions ----------
create table plans (
  id text primary key, name text not null, monthly_price numeric(12,2) not null check (monthly_price >= 0),
  max_branches int, max_staff int, features text[] not null default '{}', active boolean not null default true
);
create table orgs (
  id uuid primary key, name text not null, clinic_type text not null, timezone text not null default 'Asia/Kolkata',
  settings jsonb not null default '{}', created_at timestamptz not null default now(), closed_at timestamptz
);
create table subscriptions (
  org_id uuid primary key references orgs, plan_id text not null references plans,
  status text not null check (status in ('trial','active','past_due','cancelled')),
  period_ends_at timestamptz not null, updated_at timestamptz not null default now()
);

-- What a clinic owes us for its plan. Amounts are fixed when the invoice is made, so a later price change can't alter it.
create table invoices (
  org_id uuid not null references orgs, id uuid not null, number text not null unique, plan_id text not null references plans, period_from date not null, period_to date not null check (period_to > period_from),
  amount numeric(12,2) not null check (amount >= 0), gst numeric(12,2) not null default 0 check (gst >= 0), total numeric(12,2) generated always as (amount + gst) stored,
  due_on date not null, paid_at timestamptz, cancelled_at timestamptz, created_at timestamptz not null default now(), primary key (org_id, id), check (paid_at is null or cancelled_at is null)
);
-- Each try at paying an invoice through the NTT DATA (atom) gateway. Our reference goes out with the order and comes back with the result.
create table gateway_payments (
  org_id uuid not null, id uuid not null, invoice_id uuid not null, our_ref text not null unique, amount numeric(12,2) not null check (amount > 0),
  status text not null default 'started' check (status in ('started','paid','failed','refunded')), gateway_ref text unique, status_code text, method text, checked_at timestamptz, created_at timestamptz not null default now(),
  primary key (org_id, id), foreign key (org_id, invoice_id) references invoices, check (status in ('started','failed') or gateway_ref is not null)
);
create unique index gateway_payments_once on gateway_payments (org_id, invoice_id) where status = 'paid';
create index on gateway_payments (created_at) where status = 'started';
-- The only way an invoice becomes paid. The amount must match, and hearing the same result twice changes nothing.
create function app.confirm_payment(ref text, paid numeric, gw_ref text, code text, how text) returns text language plpgsql as $$
declare g gateway_payments; i invoices; begin
  select * into g from gateway_payments where our_ref = ref for update;
  if not found then return 'unknown'; end if;
  if g.status in ('paid','refunded') then return case when g.gateway_ref = gw_ref then 'already done' else 'needs a person' end; end if;
  if paid is distinct from g.amount then return 'wrong amount'; end if;
  select * into i from invoices where org_id = g.org_id and id = g.invoice_id for update;
  if i.paid_at is not null or i.cancelled_at is not null then return 'needs a person'; end if; -- paid twice, or paid after cancelling: refund by hand
  update gateway_payments set status = 'paid', gateway_ref = gw_ref, status_code = code, method = how, checked_at = now() where org_id = g.org_id and id = g.id;
  update invoices set paid_at = now() where org_id = i.org_id and id = i.id;
  update subscriptions set status = 'active', plan_id = i.plan_id, period_ends_at = greatest(period_ends_at, (i.period_to + 1)::timestamptz), updated_at = now() where org_id = i.org_id;
  return 'paid';
end $$;

-- ---------- clinic structure ----------
create table branches (
  org_id uuid not null references orgs, id uuid not null, name text not null, address text not null default '', phone text not null default '',
  receipt_prefix text not null, hours jsonb not null default '{}', active boolean not null default true, primary key (org_id, id), unique (org_id, receipt_prefix)
);
create table roles (
  org_id uuid not null references orgs, id uuid not null, name text not null, note text not null default '', perms text[] not null default '{}', locked boolean not null default false,
  primary key (org_id, id)
);
create unique index roles_name on roles (org_id, lower(name));
create table members (
  org_id uuid not null references orgs, id uuid not null, user_id uuid references users, role_id uuid not null, name text not null, phone text not null, job_title text not null default '', department text not null default '',
  is_doctor boolean not null default false, fee numeric(12,2) check (fee >= 0), discount_limit numeric(12,2) not null default 0 check (discount_limit >= 0),
  shift jsonb not null default '{}', pin_hash text, active boolean not null default true, created_at timestamptz not null default now(),
  primary key (org_id, id), unique (org_id, user_id), foreign key (org_id, role_id) references roles
);
create index on members (user_id);
create table member_branches (
  org_id uuid not null, member_id uuid not null, branch_id uuid not null, primary key (org_id, member_id, branch_id),
  foreign key (org_id, member_id) references members, foreign key (org_id, branch_id) references branches
);

-- An emailed link that joins a person's login to the staff record made for them.
create table invites (
  org_id uuid not null, id uuid not null, member_id uuid not null, email text not null, token_hash text not null unique, expires_at timestamptz not null, accepted_at timestamptz, cancelled_at timestamptz,
  created_at timestamptz not null default now(), primary key (org_id, id), foreign key (org_id, member_id) references members
);
create index on invites (org_id, member_id);

-- ---------- numbers: patient IDs, tokens and receipts, with no repeats when two people press at once ----------
create table counters (org_id uuid not null references orgs, key text not null, value bigint not null, primary key (org_id, key));
create function app.next_number(k text) returns bigint language sql as $$
  insert into counters as c (org_id, key, value) values (app.org(), k, 1) on conflict (org_id, key) do update set value = c.value + 1 returning value $$;

-- ---------- patients (shared by all branches of a clinic) ----------
create table patients (
  org_id uuid not null references orgs, id uuid not null, code text not null, name text not null, phone text not null, gender text not null check (gender in ('Male','Female','Other')),
  born_on date, age_noted smallint, age_noted_on date, address text not null default '', blood_group text not null default '', allergies text not null default '', conditions text not null default '',
  emergency jsonb not null default '{}', case_sheet jsonb not null default '{}', consent_at timestamptz, version int not null default 1,
  created_at timestamptz not null default now(), deleted_at timestamptz, primary key (org_id, id), unique (org_id, code)
);
create index on patients (org_id, phone);
create index on patients (org_id, lower(name));

-- ---------- visits and what was charged ----------
create table visits (
  org_id uuid not null references orgs, id uuid not null, branch_id uuid not null, patient_id uuid not null, doctor_id uuid not null, day date not null,
  token_series text not null default '', token int not null check (token > 0), status text not null check (status in ('waiting','consult','done','cancelled')), is_new boolean not null,
  complaint text not null default '', diagnosis text not null default '', advice text not null default '', discount numeric(12,2) not null default 0 check (discount >= 0), receipt_no text,
  follow_up date, follow_done boolean not null default false, version int not null default 1,
  created_at timestamptz not null default now(), started_at timestamptz, done_at timestamptz,
  primary key (org_id, id), unique (org_id, branch_id, day, token_series, token), unique (org_id, receipt_no),
  foreign key (org_id, branch_id) references branches, foreign key (org_id, patient_id) references patients, foreign key (org_id, doctor_id) references members
);
create unique index visits_one_open_token on visits (org_id, patient_id, day) where status in ('waiting','consult');
create unique index visits_one_at_a_time on visits (org_id, doctor_id, day) where status = 'consult';
create index on visits (org_id, patient_id, day desc);
create index on visits (org_id, follow_up) where follow_up is not null and not follow_done;
create table treatments (
  org_id uuid not null references orgs, id uuid not null, name text not null, price numeric(12,2) not null check (price >= 0), minutes smallint, note text not null default '', active boolean not null default true, primary key (org_id, id)
);
create table visit_charges (
  org_id uuid not null, id uuid not null, visit_id uuid not null, kind text not null check (kind in ('consultation','treatment')), treatment_id uuid, name text not null, price numeric(12,2) not null check (price >= 0),
  primary key (org_id, id), foreign key (org_id, visit_id) references visits, foreign key (org_id, treatment_id) references treatments
);
create index on visit_charges (org_id, visit_id);
create table prescriptions (
  org_id uuid not null, id uuid not null, visit_id uuid not null, position smallint not null, medicine text not null, dose text not null default '', duration text not null default '', note text not null default '',
  primary key (org_id, id), foreign key (org_id, visit_id) references visits
);
create index on prescriptions (org_id, visit_id);

-- ---------- products ----------
create table products (
  org_id uuid not null references orgs, id uuid not null, name text not null, category text not null, unit text not null, price numeric(12,2) not null check (price >= 0), cost numeric(12,2) not null default 0 check (cost >= 0),
  gst_percent numeric(5,2) not null default 0 check (gst_percent between 0 and 100), warn_at numeric(12,3) not null default 0, sku text not null default '', note text not null default '', archived boolean not null default false, version int not null default 1, primary key (org_id, id)
);
create table sales (
  org_id uuid not null references orgs, id uuid not null, branch_id uuid not null, receipt_no text not null, patient_id uuid, customer text not null, phone text not null default '', discount numeric(12,2) not null default 0 check (discount >= 0),
  note text not null default '', sold_by uuid not null, sold_at timestamptz not null default now(), primary key (org_id, id), unique (org_id, receipt_no),
  foreign key (org_id, branch_id) references branches, foreign key (org_id, patient_id) references patients, foreign key (org_id, sold_by) references members
);
create table sale_items (
  org_id uuid not null, id uuid not null, sale_id uuid not null, product_id uuid not null, name text not null, unit text not null, qty numeric(12,3) not null check (qty > 0),
  price numeric(12,2) not null, cost numeric(12,2) not null, gst_percent numeric(5,2) not null, primary key (org_id, id), foreign key (org_id, sale_id) references sales, foreign key (org_id, product_id) references products
);
create index on sale_items (org_id, sale_id);
-- Stock is the sum of its movements, so there is always a reason for the number on the shelf.
create table stock_moves (
  org_id uuid not null, id uuid not null, branch_id uuid not null, product_id uuid not null, qty numeric(12,3) not null check (qty <> 0), reason text not null check (reason in ('opening','restock','sale','return','count','expired')),
  sale_id uuid, batch text not null default '', expires_on date, by_member uuid not null, at timestamptz not null default now(), primary key (org_id, id),
  foreign key (org_id, branch_id) references branches, foreign key (org_id, product_id) references products, foreign key (org_id, sale_id) references sales, foreign key (org_id, by_member) references members
);
create index on stock_moves (org_id, product_id, branch_id);

-- ---------- payments: never changed or deleted; a mistake is corrected by a second, negative entry ----------
create table payments (
  org_id uuid not null references orgs, id uuid not null, branch_id uuid not null, visit_id uuid, sale_id uuid, amount numeric(12,2) not null check (amount <> 0), mode text not null check (mode in ('Cash','UPI','Card','Other')),
  corrects_id uuid, reason text not null default '', by_member uuid not null, at timestamptz not null default now(), primary key (org_id, id),
  check (num_nonnulls(visit_id, sale_id) = 1), check ((amount < 0) = (corrects_id is not null)), check (corrects_id is null or reason <> ''),
  foreign key (org_id, branch_id) references branches, foreign key (org_id, visit_id) references visits, foreign key (org_id, sale_id) references sales, foreign key (org_id, corrects_id) references payments, foreign key (org_id, by_member) references members
);
create index on payments (org_id, visit_id); create index on payments (org_id, sale_id); create index on payments (org_id, branch_id, at);

-- ---------- photos: the file is in private storage, only its key is here ----------
create table files (
  org_id uuid not null references orgs, id uuid not null, kind text not null check (kind in ('bill','product','member','logo','walkin_logo')), owner_id uuid, storage_key text not null unique, bytes int not null check (bytes > 0), created_at timestamptz not null default now(), primary key (org_id, id)
);
create index on files (org_id, owner_id);

-- ---------- history and sync ----------
create table audit_log (
  org_id uuid not null references orgs, id uuid not null, member_id uuid, user_id uuid, action text not null, entity text not null, entity_id uuid, detail jsonb not null default '{}', ip inet, at timestamptz not null default now(), primary key (org_id, id)
);
create index on audit_log (org_id, entity, entity_id, at desc);
-- A phone may send the same change twice after losing its connection. The second one gets the first one's answer.
create table requests_seen (org_id uuid not null references orgs, id uuid not null, result jsonb not null, at timestamptz not null default now(), primary key (org_id, id));
-- What changed, for phones to catch up. Rows are read only once every older transaction has finished, so none is skipped.
create table changes (org_id uuid not null, seq bigint generated always as identity, tx xid8 not null default pg_current_xact_id(), entity text not null, entity_id uuid not null, primary key (org_id, seq));
create index on changes (org_id, tx, seq);
create function app.note_change() returns trigger language plpgsql as $$
begin insert into changes (org_id, entity, entity_id) values (new.org_id, tg_table_name, new.id); return null; end $$;
create function app.refuse() returns trigger language plpgsql as $$
begin raise exception '% records can''t be changed or deleted', tg_table_name using errcode = 'restrict_violation'; end $$;

do $$ declare t text; begin
  foreach t in array array['branches','roles','members','patients','visits','treatments','visit_charges','prescriptions','products','sales','stock_moves','payments','files'] loop
    execute format('create trigger note_change after insert or update on %I for each row execute function app.note_change()', t);
  end loop;
  foreach t in array array['payments','stock_moves','audit_log'] loop
    execute format('create trigger keep before update or delete on %I for each row execute function app.refuse()', t);
  end loop;
end $$;

-- ---------- clinic separation: the database itself refuses other clinics' rows ----------
do $$ declare t text; begin
  for t in select c.table_name from information_schema.columns c join information_schema.tables b using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'org_id' and b.table_type = 'BASE TABLE' loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy own_clinic on %I using (org_id = app.org()) with check (org_id = app.org())', t);
  end loop;
end $$;
alter table orgs enable row level security; alter table orgs force row level security;
create policy own_clinic on orgs using (id = app.org()) with check (id = app.org());
-- Before a clinic is chosen, a signed-in person may see only their own memberships and those clinics' names.
-- Once one is chosen these stop applying, so a doctor's record at another clinic never shows up in this one.
create policy my_memberships on members for select using (app.org() is null and user_id = app.usr());
create policy my_clinics on orgs for select using (app.org() is null and exists (select 1 from members m where m.org_id = orgs.id and m.user_id = app.usr() and m.active));

-- ---------- the API signs in as this role, which owns nothing and can't switch the rules off ----------
do $$ begin if not exists (select 1 from pg_roles where rolname = 'clinic_api') then create role clinic_api nologin nosuperuser nobypassrls; end if; end $$;
grant usage on schema public, app to clinic_api;
grant select, insert, update on all tables in schema public to clinic_api;
grant delete on visit_charges, prescriptions, member_branches, files, sessions, requests_seen to clinic_api;
revoke update on payments, stock_moves, audit_log, changes from clinic_api;
revoke insert, update on plans, subscriptions, invoices, gateway_payments from clinic_api;
revoke execute on function app.confirm_payment from public;
-- A new clinic gets one trial. This is the only way the API can touch a subscription, and it can't be repeated.
insert into plans (id, name, monthly_price) values ('trial', 'Trial', 0);
create function app.start_trial(days int) returns void language sql security definer set search_path = public, pg_temp as $$
  insert into subscriptions (org_id, plan_id, status, period_ends_at) values (app.org(), 'trial', 'trial', now() + make_interval(days => days)) on conflict do nothing $$;
revoke execute on function app.start_trial from public;
grant execute on all functions in schema app to clinic_api;
revoke execute on function app.confirm_payment from clinic_api;

-- Our own billing code signs in separately. It can handle every clinic's plan, and can't read any patient.
do $$ begin if not exists (select 1 from pg_roles where rolname = 'clinic_billing') then create role clinic_billing nologin nosuperuser nobypassrls; end if; end $$;
grant usage on schema public, app to clinic_billing;
grant select on plans, orgs to clinic_billing;
grant select, insert, update on subscriptions, invoices, gateway_payments to clinic_billing;
grant execute on function app.confirm_payment, app.org, app.usr to clinic_billing;
create policy billing on orgs for select to clinic_billing using (true);
create policy billing on subscriptions to clinic_billing using (true) with check (true);
create policy billing on invoices to clinic_billing using (true) with check (true);
create policy billing on gateway_payments to clinic_billing using (true) with check (true);
