-- Proves the promises made in the database itself. SchemaTests runs it with psql on a new database.
create function pg_temp.id(n int) returns uuid language sql as $$ select ('00000000-0000-7000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.fails(what text, q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlstate <> want then raise exception 'FAIL %: got % %', what, sqlstate, sqlerrm; end if; raise notice 'ok   %', what; return; end;
  raise exception 'FAIL %: it was allowed', what; end $$;
create function pg_temp.same(what text, got anyelement, want anyelement) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'FAIL %: got %, wanted %', what, got, want; end if; raise notice 'ok   %', what; end $$;

insert into users (id, email, name, password_hash) values (pg_temp.id(1), 'a@example.test', 'Visiting doctor', 'x'), (pg_temp.id(2), 'b@example.test', 'Other', 'x');
set role clinic_api;
do $$ declare o int; begin foreach o in array array[100, 200] loop
  perform set_config('app.org_id', pg_temp.id(o)::text, false);
  insert into orgs (id, name, clinic_type) values (pg_temp.id(o), 'Clinic ' || o, 'Naturopathy');
  insert into branches (org_id, id, name, receipt_prefix) values (pg_temp.id(o), pg_temp.id(o+1), 'Main', 'M');
  insert into roles (org_id, id, name, locked) values (pg_temp.id(o), pg_temp.id(o+2), 'Admin', true);
  insert into members (org_id, id, user_id, role_id, name, phone, is_doctor) values (pg_temp.id(o), pg_temp.id(o+3), pg_temp.id(1), pg_temp.id(o+2), 'Dr', '9', true);
  insert into patients (org_id, id, code, name, phone, gender) values (pg_temp.id(o), pg_temp.id(o+4), 'P-1', 'Meena', '9', 'Female'), (pg_temp.id(o), pg_temp.id(o+5), 'P-2', 'Ravi', '9', 'Male');
  insert into visits (org_id, id, branch_id, patient_id, doctor_id, day, token, status, is_new) values (pg_temp.id(o), pg_temp.id(o+6), pg_temp.id(o+1), pg_temp.id(o+4), pg_temp.id(o+3), '2026-12-31', app.next_number('token:M:2026-12-31'), 'consult', true);
  insert into payments (org_id, id, branch_id, visit_id, amount, mode, by_member) values (pg_temp.id(o), pg_temp.id(o+7), pg_temp.id(o+1), pg_temp.id(o+6), 300, 'Cash', pg_temp.id(o+3));
end loop; end $$;

-- signed in to clinic 100
select set_config('app.org_id', pg_temp.id(100)::text, false) \g /dev/null
select pg_temp.same('a clinic sees only its own patients', (select count(*) from patients), 2::bigint) \g /dev/null
select pg_temp.fails('writing into another clinic is refused', format('insert into treatments (org_id, id, name, price) values (%L, %L, ''x'', 1)', pg_temp.id(200), pg_temp.id(900)), '42501') \g /dev/null
select pg_temp.fails('a visit can''t point at another clinic''s patient', format('insert into visits (org_id, id, branch_id, patient_id, doctor_id, day, token, status, is_new) values (%L, %L, %L, %L, %L, ''2026-12-31'', 9, ''waiting'', true)', pg_temp.id(100), pg_temp.id(901), pg_temp.id(101), pg_temp.id(204), pg_temp.id(103)), '23503') \g /dev/null
select pg_temp.fails('a patient can''t hold two open tokens', format('insert into visits (org_id, id, branch_id, patient_id, doctor_id, day, token, status, is_new) values (%L, %L, %L, %L, %L, ''2026-12-31'', 2, ''waiting'', false)', pg_temp.id(100), pg_temp.id(902), pg_temp.id(101), pg_temp.id(104), pg_temp.id(103)), '23505') \g /dev/null
select pg_temp.fails('a doctor sees one patient at a time', format('insert into visits (org_id, id, branch_id, patient_id, doctor_id, day, token, status, is_new) values (%L, %L, %L, %L, %L, ''2026-12-31'', 2, ''consult'', false)', pg_temp.id(100), pg_temp.id(903), pg_temp.id(101), pg_temp.id(105), pg_temp.id(103)), '23505') \g /dev/null
select pg_temp.fails('two patients can''t get the same token', format('insert into visits (org_id, id, branch_id, patient_id, doctor_id, day, token, status, is_new) values (%L, %L, %L, %L, %L, ''2026-12-31'', 1, ''waiting'', false)', pg_temp.id(100), pg_temp.id(904), pg_temp.id(101), pg_temp.id(105), pg_temp.id(103)), '23505') \g /dev/null
select pg_temp.fails('a payment can''t be edited', 'update payments set amount = 1', '42501') \g /dev/null
select pg_temp.fails('a payment can''t be deleted', 'delete from payments', '42501') \g /dev/null
select pg_temp.fails('a correction needs the payment it corrects', format('insert into payments (org_id, id, branch_id, visit_id, amount, mode, by_member) values (%L, %L, %L, %L, -100, ''Cash'', %L)', pg_temp.id(100), pg_temp.id(905), pg_temp.id(101), pg_temp.id(106), pg_temp.id(103)), '23514') \g /dev/null
insert into payments (org_id, id, branch_id, visit_id, amount, mode, corrects_id, reason, by_member) values (pg_temp.id(100), pg_temp.id(906), pg_temp.id(101), pg_temp.id(106), -100, 'Cash', pg_temp.id(107), 'typed wrong', pg_temp.id(103));
select pg_temp.same('a correction brings the total down', (select sum(amount) from payments), 200.00) \g /dev/null
select pg_temp.fails('the API can''t give a clinic a free plan', format('insert into subscriptions values (%L, ''pro'', ''active'', now())', pg_temp.id(100)), '42501') \g /dev/null
select pg_temp.same('saved records are listed for phones to fetch', (select count(*) from changes where entity = 'patients' and tx < pg_snapshot_xmin(pg_current_snapshot())), 2::bigint) \g /dev/null

select set_config('app.user_id', pg_temp.id(1)::text, false) \g /dev/null
select pg_temp.same('a doctor''s record at another clinic stays hidden in this one', (select count(*) from members), 1::bigint) \g /dev/null
select pg_temp.same('and so does the other clinic', (select count(*) from orgs), 1::bigint) \g /dev/null
select app.start_trial(30), app.start_trial(9999) \g /dev/null
select pg_temp.same('a clinic gets one trial, once', (select count(*) from subscriptions where period_ends_at < now() + interval '31 days'), 1::bigint) \g /dev/null

-- signed in, but no clinic chosen yet
select set_config('app.org_id', '', false), set_config('app.user_id', pg_temp.id(1)::text, false) \g /dev/null
select pg_temp.same('one login lists both of its clinics', (select count(*) from orgs), 2::bigint) \g /dev/null
select pg_temp.same('no patients show before a clinic is chosen', (select count(*) from patients), 0::bigint) \g /dev/null
select set_config('app.user_id', pg_temp.id(2)::text, false) \g /dev/null
select pg_temp.same('someone else sees neither clinic', (select count(*) from orgs), 0::bigint) \g /dev/null
reset role;
select pg_temp.fails('even the database owner can''t edit a payment', 'update payments set amount = 1', '23001') \g /dev/null

-- plan payments
insert into plans (id, name, monthly_price) values ('basic', 'Basic', 1000);
set role clinic_billing;
update subscriptions set period_ends_at = '2027-01-01' where org_id = pg_temp.id(100);
insert into invoices (org_id, id, number, plan_id, period_from, period_to, amount, gst, due_on) values (pg_temp.id(100), pg_temp.id(300), 'INV-1', 'basic', '2027-01-01', '2027-01-31', 1000, 180, '2027-01-05');
insert into gateway_payments (org_id, id, invoice_id, our_ref, amount) values (pg_temp.id(100), pg_temp.id(301), pg_temp.id(300), 'CA1', 1180), (pg_temp.id(100), pg_temp.id(302), pg_temp.id(300), 'CA2', 1180);
select pg_temp.same('a payment with the wrong amount is not accepted', app.confirm_payment('CA1', 1, 'G1', 'OTS0000', 'UPI'), 'wrong amount') \g /dev/null
select pg_temp.same('a result for an unknown order is not accepted', app.confirm_payment('nope', 1180, 'G1', 'OTS0000', 'UPI'), 'unknown') \g /dev/null
select pg_temp.same('the right amount pays the invoice', app.confirm_payment('CA1', 1180, 'G1', 'OTS0000', 'UPI'), 'paid') \g /dev/null
select pg_temp.same('hearing the same result twice changes nothing', app.confirm_payment('CA1', 1180, 'G1', 'OTS0000', 'UPI'), 'already done') \g /dev/null
select pg_temp.same('paying the same invoice twice is flagged for a refund', app.confirm_payment('CA2', 1180, 'G2', 'OTS0000', 'UPI'), 'needs a person') \g /dev/null
select pg_temp.same('paying turns the plan on', (select status || ' ' || to_char(period_ends_at, 'YYYY-MM-DD') from subscriptions), 'active 2027-02-01') \g /dev/null
select pg_temp.fails('billing can''t read patients', 'select * from patients', '42501') \g /dev/null
set role clinic_api;
select pg_temp.fails('a clinic can''t mark its own invoice paid', 'select app.confirm_payment(''CA2'', 1180, ''x'', ''x'', ''x'')', '42501') \g /dev/null
select set_config('app.org_id', pg_temp.id(200)::text, false) \g /dev/null
select pg_temp.same('a clinic can''t see another clinic''s invoices', (select count(*) from invoices), 0::bigint) \g /dev/null
