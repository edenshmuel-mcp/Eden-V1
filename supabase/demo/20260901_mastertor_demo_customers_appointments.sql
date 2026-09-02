-- Safe documentation template for creating MasterTor demo customers and appointments.
--
-- IMPORTANT:
-- - This file intentionally contains no real customer contact details.
-- - Copy it to a git-ignored local file before replacing placeholders.
-- - Do not commit the populated local copy.
-- - Review the transaction and run it manually only against the intended project.
-- - Green API notifications are not invoked by this template.

begin;

create temporary table demo_seed_input (
  demo_key text primary key,
  full_name text not null,
  phone_placeholder text not null,
  email_placeholder text not null,
  staff_slot smallint not null check (staff_slot in (1, 2)),
  appointment_date_placeholder text not null,
  appointment_time_placeholder text not null
) on commit drop;

insert into demo_seed_input (
  demo_key,
  full_name,
  phone_placeholder,
  email_placeholder,
  staff_slot,
  appointment_date_placeholder,
  appointment_time_placeholder
)
values
  ('demo-01', 'לקוח הדגמה 01', '{{PHONE_01}}', 'demo01@example.invalid', 1, '{{DATE_01}}', '{{TIME_01}}'),
  ('demo-02', 'לקוח הדגמה 02', '{{PHONE_02}}', 'demo02@example.invalid', 1, '{{DATE_02}}', '{{TIME_02}}'),
  ('demo-03', 'לקוח הדגמה 03', '{{PHONE_03}}', 'demo03@example.invalid', 1, '{{DATE_03}}', '{{TIME_03}}'),
  ('demo-04', 'לקוח הדגמה 04', '{{PHONE_04}}', 'demo04@example.invalid', 1, '{{DATE_04}}', '{{TIME_04}}'),
  ('demo-05', 'לקוח הדגמה 05', '{{PHONE_05}}', 'demo05@example.invalid', 1, '{{DATE_05}}', '{{TIME_05}}'),
  ('demo-06', 'לקוח הדגמה 06', '{{PHONE_06}}', 'demo06@example.invalid', 1, '{{DATE_06}}', '{{TIME_06}}'),
  ('demo-07', 'לקוח הדגמה 07', '{{PHONE_07}}', 'demo07@example.invalid', 1, '{{DATE_07}}', '{{TIME_07}}'),
  ('demo-08', 'לקוח הדגמה 08', '{{PHONE_08}}', 'demo08@example.invalid', 1, '{{DATE_08}}', '{{TIME_08}}'),
  ('demo-09', 'לקוח הדגמה 09', '{{PHONE_09}}', 'demo09@example.invalid', 2, '{{DATE_09}}', '{{TIME_09}}'),
  ('demo-10', 'לקוח הדגמה 10', '{{PHONE_10}}', 'demo10@example.invalid', 2, '{{DATE_10}}', '{{TIME_10}}'),
  ('demo-11', 'לקוח הדגמה 11', '{{PHONE_11}}', 'demo11@example.invalid', 2, '{{DATE_11}}', '{{TIME_11}}'),
  ('demo-12', 'לקוח הדגמה 12', '{{PHONE_12}}', 'demo12@example.invalid', 2, '{{DATE_12}}', '{{TIME_12}}'),
  ('demo-13', 'לקוח הדגמה 13', '{{PHONE_13}}', 'demo13@example.invalid', 2, '{{DATE_13}}', '{{TIME_13}}'),
  ('demo-14', 'לקוח הדגמה 14', '{{PHONE_14}}', 'demo14@example.invalid', 2, '{{DATE_14}}', '{{TIME_14}}'),
  ('demo-15', 'לקוח הדגמה 15', '{{PHONE_15}}', 'demo15@example.invalid', 2, '{{DATE_15}}', '{{TIME_15}}'),
  ('demo-16', 'לקוח הדגמה 16', '{{PHONE_16}}', 'demo16@example.invalid', 2, '{{DATE_16}}', '{{TIME_16}}');

-- Replace these placeholders only in the ignored local copy:
--   {{BUSINESS_ID}}
--   {{BRANCH_ID}}
--   {{STAFF_ID_1}}
--   {{STAFF_ID_2}}
--   {{SERVICE_ID}}
--   {{PHONE_01}} ... {{PHONE_16}}
--   {{DATE_01}} ... {{DATE_16}}
--   {{TIME_01}} ... {{TIME_16}}
--
-- Add the reviewed INSERT statements for the current schema below. Keep the
-- final verification queries in the same transaction and confirm exactly:
--   16 customer rows, 16 appointment rows, 8 rows for each staff slot.

-- Safety default: this tracked template never writes application data.
rollback;
