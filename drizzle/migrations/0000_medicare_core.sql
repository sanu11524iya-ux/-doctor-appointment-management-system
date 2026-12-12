-- Roles
create type public.app_role as enum ('doctor');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can read own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

insert into public.user_roles (user_id, role)
values ('aeb7a37d-faa3-457d-a837-46c215d2b01e', 'doctor')
on conflict (user_id, role) do nothing;

-- Shared updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Practice (single row)
create table public.practice (
  id boolean primary key default true check (id),
  doctor_name text not null default '' check (char_length(doctor_name) <= 100),
  specialty text not null default '' check (char_length(specialty) <= 100),
  qualifications text not null default '' check (char_length(qualifications) <= 150),
  bio text not null default '' check (char_length(bio) <= 1000),
  clinic_name text not null default '' check (char_length(clinic_name) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  email text not null default '' check (char_length(email) <= 255),
  address text not null default '' check (char_length(address) <= 300),
  slot_minutes integer not null default 30 check (slot_minutes between 10 and 120),
  booking_window_days integer not null default 30 check (booking_window_days between 1 and 180),
  timezone text not null default 'Asia/Kolkata',
  notify_new_requests boolean not null default true,
  notify_confirmations boolean not null default true,
  notify_cancellations boolean not null default true,
  notify_upcoming boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.practice to authenticated;
grant all on public.practice to service_role;
alter table public.practice enable row level security;
create policy "Doctor manages practice" on public.practice for all to authenticated
  using ((select public.has_role((select auth.uid()), 'doctor')))
  with check ((select public.has_role((select auth.uid()), 'doctor')));
create trigger practice_updated_at before update on public.practice
  for each row execute function public.set_updated_at();

-- Working hours
create table public.working_hours (
  day_of_week smallint primary key check (day_of_week between 0 and 6),
  is_working boolean not null default false,
  start_time time not null default '09:00',
  end_time time not null default '17:00',
  break_start time,
  break_end time,
  check (start_time < end_time),
  check ((break_start is null and break_end is null) or (break_start is not null and break_end is not null and break_start < break_end))
);
grant select, insert, update, delete on public.working_hours to authenticated;
grant all on public.working_hours to service_role;
alter table public.working_hours enable row level security;
create policy "Doctor manages working hours" on public.working_hours for all to authenticated
  using ((select public.has_role((select auth.uid()), 'doctor')))
  with check ((select public.has_role((select auth.uid()), 'doctor')));

-- Blocked dates
create table public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  blocked_date date not null unique,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.blocked_dates to authenticated;
grant all on public.blocked_dates to service_role;
alter table public.blocked_dates enable row level security;
create policy "Doctor manages blocked dates" on public.blocked_dates for all to authenticated
  using ((select public.has_role((select auth.uid()), 'doctor')))
  with check ((select public.has_role((select auth.uid()), 'doctor')));

-- Patients
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other')),
  phone text not null check (char_length(phone) between 5 and 30),
  email text check (email is null or char_length(email) <= 255),
  medical_notes text not null default '' check (char_length(medical_notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index patients_name_idx on public.patients (lower(full_name));
create index patients_phone_idx on public.patients (phone);
grant select, insert, update, delete on public.patients to authenticated;
grant all on public.patients to service_role;
alter table public.patients enable row level security;
create policy "Doctor manages patients" on public.patients for all to authenticated
  using ((select public.has_role((select auth.uid()), 'doctor')))
  with check ((select public.has_role((select auth.uid()), 'doctor')));
create trigger patients_updated_at before update on public.patients
  for each row execute function public.set_updated_at();

-- Appointments
create type public.appointment_status as enum ('pending', 'confirmed', 'cancelled', 'completed');

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  appointment_date date not null,
  appointment_time time not null,
  reason text not null default '' check (char_length(reason) <= 500),
  status public.appointment_status not null default 'pending',
  source text not null default 'online' check (source in ('online', 'clinic')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index appointments_patient_idx on public.appointments (patient_id);
create index appointments_date_idx on public.appointments (appointment_date, appointment_time);
create index appointments_status_idx on public.appointments (status);
-- No two active appointments in the same slot
create unique index appointments_slot_unique on public.appointments (appointment_date, appointment_time)
  where status <> 'cancelled';
grant select, insert, update, delete on public.appointments to authenticated;
grant all on public.appointments to service_role;
alter table public.appointments enable row level security;
create policy "Doctor manages appointments" on public.appointments for all to authenticated
  using ((select public.has_role((select auth.uid()), 'doctor')))
  with check ((select public.has_role((select auth.uid()), 'doctor')));
create trigger appointments_updated_at before update on public.appointments
  for each row execute function public.set_updated_at();

-- Notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('new_request', 'confirmed', 'cancelled')),
  title text not null,
  message text not null,
  appointment_id uuid references public.appointments(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_created_idx on public.notifications (created_at desc);
create index notifications_appointment_idx on public.notifications (appointment_id);
grant select, insert, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Doctor manages notifications" on public.notifications for all to authenticated
  using ((select public.has_role((select auth.uid()), 'doctor')))
  with check ((select public.has_role((select auth.uid()), 'doctor')));

create or replace function public.notify_appointment_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _name text;
  _when text;
begin
  select full_name into _name from public.patients where id = new.patient_id;
  _when := to_char(new.appointment_date, 'Dy, DD Mon YYYY') || ' at ' || to_char(new.appointment_time, 'HH12:MI AM');
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      insert into public.notifications (type, title, message, appointment_id)
      values ('new_request', 'New appointment request', coalesce(_name, 'A patient') || ' requested ' || _when, new.id);
    end if;
  elsif new.status is distinct from old.status then
    if new.status = 'confirmed' then
      insert into public.notifications (type, title, message, appointment_id)
      values ('confirmed', 'Appointment confirmed', coalesce(_name, 'Patient') || ' is confirmed for ' || _when, new.id);
    elsif new.status = 'cancelled' then
      insert into public.notifications (type, title, message, appointment_id)
      values ('cancelled', 'Appointment cancelled', coalesce(_name, 'Patient') || '''s appointment on ' || _when || ' was cancelled', new.id);
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.notify_appointment_change() from public, anon, authenticated;
create trigger appointments_notify after insert or update of status on public.appointments
  for each row execute function public.notify_appointment_change();

-- Public booking helpers (the only things signed-out visitors can call)
create or replace function public.public_available_slots(_date date)
returns table (slot time) language plpgsql stable security definer set search_path = public as $$
declare
  p public.practice%rowtype;
  h public.working_hours%rowtype;
  now_local timestamp;
  m integer;
  end_m integer;
  bs integer;
  be integer;
begin
  select * into p from public.practice limit 1;
  if not found or _date is null then return; end if;
  now_local := now() at time zone p.timezone;
  if _date < now_local::date or _date > now_local::date + p.booking_window_days then return; end if;
  if exists (select 1 from public.blocked_dates b where b.blocked_date = _date) then return; end if;
  select * into h from public.working_hours w where w.day_of_week = extract(dow from _date)::int;
  if not found or not h.is_working then return; end if;
  m := (extract(epoch from h.start_time) / 60)::int;
  end_m := (extract(epoch from h.end_time) / 60)::int;
  bs := (extract(epoch from h.break_start) / 60)::int;
  be := (extract(epoch from h.break_end) / 60)::int;
  while m + p.slot_minutes <= end_m loop
    slot := make_time(m / 60, m % 60, 0);
    if not (bs is not null and be is not null and m < be and m + p.slot_minutes > bs)
       and (_date > now_local::date or slot > now_local::time)
       and not exists (
         select 1 from public.appointments a
         where a.appointment_date = _date and a.appointment_time = slot and a.status <> 'cancelled')
    then
      return next;
    end if;
    m := m + p.slot_minutes;
  end loop;
end $$;

create or replace function public.public_booking_info()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'doctor_name', p.doctor_name,
    'specialty', p.specialty,
    'qualifications', p.qualifications,
    'clinic_name', p.clinic_name,
    'address', p.address,
    'phone', p.phone,
    'slot_minutes', p.slot_minutes,
    'booking_window_days', p.booking_window_days,
    'today', (now() at time zone p.timezone)::date,
    'working_days', coalesce((select jsonb_agg(w.day_of_week order by w.day_of_week) from public.working_hours w where w.is_working), '[]'::jsonb),
    'blocked_dates', coalesce((select jsonb_agg(b.blocked_date order by b.blocked_date) from public.blocked_dates b where b.blocked_date >= (now() at time zone p.timezone)::date), '[]'::jsonb)
  ) from public.practice p limit 1
$$;

create or replace function public.public_book_appointment(
  _name text, _phone text, _email text, _date date, _time time, _reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _patient uuid;
  _appointment uuid;
  n text := btrim(coalesce(_name, ''));
  ph text := btrim(coalesce(_phone, ''));
  em text := nullif(lower(btrim(coalesce(_email, ''))), '');
  rs text := btrim(coalesce(_reason, ''));
begin
  if char_length(n) < 2 or char_length(n) > 100 then raise exception 'INVALID_NAME'; end if;
  if ph !~ '^[0-9+() -]{7,20}$' then raise exception 'INVALID_PHONE'; end if;
  if em is not null and (char_length(em) > 255 or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'INVALID_EMAIL'; end if;
  if char_length(rs) < 3 or char_length(rs) > 500 then raise exception 'INVALID_REASON'; end if;
  if not exists (select 1 from public.public_available_slots(_date) s where s.slot = _time) then
    raise exception 'SLOT_UNAVAILABLE';
  end if;

  select id into _patient from public.patients
   where phone = ph and lower(full_name) = lower(n) order by created_at limit 1;
  if _patient is null then
    insert into public.patients (full_name, phone, email) values (n, ph, em) returning id into _patient;
  end if;

  begin
    insert into public.appointments (patient_id, appointment_date, appointment_time, reason, status, source)
    values (_patient, _date, _time, rs, 'pending', 'online') returning id into _appointment;
  exception when unique_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;
  return _appointment;
end $$;

revoke execute on function public.public_available_slots(date) from public;
revoke execute on function public.public_booking_info() from public;
revoke execute on function public.public_book_appointment(text, text, text, date, time, text) from public;
grant execute on function public.public_available_slots(date) to anon, authenticated, service_role;
grant execute on function public.public_booking_info() to anon, authenticated, service_role;
grant execute on function public.public_book_appointment(text, text, text, date, time, text) to anon, authenticated, service_role;

-- Starting data
insert into public.practice (doctor_name, specialty, qualifications, bio, clinic_name, phone, email, address)
values ('Dr. Shah Jahan', 'General Physician', 'MBBS, MD (General Medicine)',
  'Caring for families with a focus on preventive care, chronic conditions and everyday health concerns.',
  'MediCare Clinic', '+91 00000 00000', 'clinic@example.com', 'Clinic address goes here');

insert into public.working_hours (day_of_week, is_working, start_time, end_time, break_start, break_end) values
  (0, false, '09:00', '13:00', null, null),
  (1, true, '09:00', '17:00', '13:00', '14:00'),
  (2, true, '09:00', '17:00', '13:00', '14:00'),
  (3, true, '09:00', '17:00', '13:00', '14:00'),
  (4, true, '09:00', '17:00', '13:00', '14:00'),
  (5, true, '09:00', '17:00', '13:00', '14:00'),
  (6, true, '09:00', '13:00', null, null);

insert into public.blocked_dates (blocked_date, reason) values
  ('2026-12-25', 'Christmas Day'),
  ('2027-01-01', 'New Year''s Day'),
  ('2027-01-26', 'Republic Day');

insert into public.patients (id, full_name, date_of_birth, gender, phone, email, medical_notes, created_at) values
  ('10000000-0000-0000-0000-000000000001', 'Aarav Mehta', '1988-04-12', 'male', '+91 90000 00001', 'aarav.mehta@example.com', 'Mild hypertension. On amlodipine 5 mg once daily. Review blood pressure every visit.', now() - interval '120 days'),
  ('10000000-0000-0000-0000-000000000002', 'Priya Nair', '1994-09-03', 'female', '+91 90000 00002', 'priya.nair@example.com', 'Seasonal allergic rhinitis. Allergic to penicillin.', now() - interval '110 days'),
  ('10000000-0000-0000-0000-000000000003', 'Rohan Gupta', '1979-01-25', 'male', '+91 90000 00003', 'rohan.gupta@example.com', 'Type 2 diabetes since 2019. Metformin 500 mg twice daily. HbA1c due in January.', now() - interval '95 days'),
  ('10000000-0000-0000-0000-000000000004', 'Sneha Reddy', '2001-06-17', 'female', '+91 90000 00004', 'sneha.reddy@example.com', 'Recurring migraines, usually triggered by lack of sleep.', now() - interval '90 days'),
  ('10000000-0000-0000-0000-000000000005', 'Imran Khan', '1965-11-30', 'male', '+91 90000 00005', null, 'Osteoarthritis of both knees. Advised physiotherapy and weight management.', now() - interval '80 days'),
  ('10000000-0000-0000-0000-000000000006', 'Kavya Iyer', '1990-02-08', 'female', '+91 90000 00006', 'kavya.iyer@example.com', 'Hypothyroidism. Levothyroxine 50 mcg. TSH checked every 6 months.', now() - interval '75 days'),
  ('10000000-0000-0000-0000-000000000007', 'Vikram Singh', '1983-07-21', 'male', '+91 90000 00007', 'vikram.singh@example.com', 'Lower back pain related to desk work. No red flags.', now() - interval '60 days'),
  ('10000000-0000-0000-0000-000000000008', 'Ananya Das', '2012-03-14', 'female', '+91 90000 00008', null, 'Childhood asthma, well controlled with inhaler. Visits with a parent.', now() - interval '55 days'),
  ('10000000-0000-0000-0000-000000000009', 'Farhan Ali', '1997-12-05', 'male', '+91 90000 00009', 'farhan.ali@example.com', '', now() - interval '40 days'),
  ('10000000-0000-0000-0000-000000000010', 'Meera Joshi', '1958-08-19', 'female', '+91 90000 00010', 'meera.joshi@example.com', 'Hypertension and high cholesterol. On telmisartan and atorvastatin.', now() - interval '35 days'),
  ('10000000-0000-0000-0000-000000000011', 'Arjun Pillai', '1992-05-27', 'male', '+91 90000 00011', 'arjun.pillai@example.com', 'Acid reflux. Advised diet changes.', now() - interval '25 days'),
  ('10000000-0000-0000-0000-000000000012', 'Nisha Verma', '1986-10-11', 'female', '+91 90000 00012', 'nisha.verma@example.com', '', now() - interval '18 days'),
  ('10000000-0000-0000-0000-000000000013', 'Suresh Patel', '1971-03-02', 'male', '+91 90000 00013', null, 'Former smoker. Annual chest review recommended.', now() - interval '10 days'),
  ('10000000-0000-0000-0000-000000000014', 'Zoya Sheikh', '1999-01-16', 'female', '+91 90000 00014', 'zoya.sheikh@example.com', '', now() - interval '4 days');

insert into public.appointments (patient_id, appointment_date, appointment_time, reason, status, source, created_at)
select ('10000000-0000-0000-0000-0000000000' || v.pid)::uuid, t.d + v.off, v.tm::time, v.reason,
       v.st::public.appointment_status, v.src, now() + make_interval(days => least(v.off, 0) - 3)
from (values
  ('03', -26, '09:30', 'Diabetes follow-up', 'completed', 'clinic'),
  ('01', -26, '11:00', 'Blood pressure check', 'completed', 'online'),
  ('05', -24, '10:00', 'Knee pain', 'completed', 'clinic'),
  ('06', -23, '14:30', 'Thyroid review', 'completed', 'online'),
  ('02', -22, '09:00', 'Allergy symptoms', 'cancelled', 'online'),
  ('10', -19, '10:30', 'Routine check-up', 'completed', 'clinic'),
  ('07', -19, '15:00', 'Back pain', 'completed', 'online'),
  ('08', -18, '11:30', 'Asthma review', 'completed', 'clinic'),
  ('04', -17, '09:30', 'Migraine', 'completed', 'online'),
  ('09', -16, '16:00', 'Fever and sore throat', 'cancelled', 'online'),
  ('01', -15, '10:00', 'Blood pressure check', 'completed', 'online'),
  ('11', -12, '09:00', 'Stomach discomfort', 'completed', 'online'),
  ('03', -12, '11:00', 'Diabetes follow-up', 'completed', 'clinic'),
  ('12', -11, '14:00', 'Skin rash', 'completed', 'online'),
  ('05', -10, '10:30', 'Knee pain follow-up', 'completed', 'clinic'),
  ('06', -10, '15:30', 'Fatigue', 'cancelled', 'online'),
  ('10', -9, '09:30', 'Cholesterol review', 'completed', 'clinic'),
  ('02', -8, '12:00', 'Allergy symptoms', 'completed', 'online'),
  ('13', -5, '09:00', 'Persistent cough', 'completed', 'online'),
  ('07', -5, '10:30', 'Back pain follow-up', 'completed', 'online'),
  ('04', -5, '15:00', 'Migraine follow-up', 'cancelled', 'online'),
  ('08', -4, '11:00', 'Asthma review', 'completed', 'clinic'),
  ('09', -4, '14:30', 'General check-up', 'completed', 'online'),
  ('11', -4, '16:00', 'Acid reflux follow-up', 'completed', 'online'),
  ('01', -3, '09:30', 'Blood pressure check', 'completed', 'online'),
  ('12', -3, '12:00', 'Skin rash follow-up', 'completed', 'online'),
  ('14', -3, '15:30', 'Vaccination advice', 'cancelled', 'online'),
  ('03', -2, '10:00', 'Diabetes follow-up', 'completed', 'clinic'),
  ('06', -2, '11:30', 'Thyroid review', 'completed', 'online'),
  ('10', -2, '14:00', 'Blood pressure check', 'completed', 'clinic'),
  ('13', -1, '09:00', 'Cough follow-up', 'completed', 'online'),
  ('05', -1, '10:30', 'Knee pain', 'completed', 'clinic'),
  ('02', -1, '14:30', 'Allergy symptoms', 'completed', 'online'),
  ('07', -1, '16:00', 'Back pain', 'cancelled', 'online'),
  ('14', 0, '09:00', 'First visit, general check-up', 'completed', 'online'),
  ('04', 0, '09:30', 'Migraine', 'completed', 'online'),
  ('11', 0, '10:00', 'Acid reflux', 'completed', 'online'),
  ('09', 0, '10:30', 'Sore throat', 'confirmed', 'online'),
  ('01', 0, '11:30', 'Blood pressure check', 'confirmed', 'clinic'),
  ('12', 0, '12:00', 'Skin rash review', 'confirmed', 'online'),
  ('08', 0, '12:30', 'Asthma review', 'pending', 'online'),
  ('03', 2, '09:30', 'Diabetes follow-up', 'confirmed', 'clinic'),
  ('06', 2, '11:00', 'Thyroid review', 'confirmed', 'online'),
  ('13', 2, '14:30', 'Chest review', 'pending', 'online'),
  ('10', 3, '10:00', 'Cholesterol review', 'confirmed', 'clinic'),
  ('02', 3, '15:00', 'Allergy symptoms', 'pending', 'online'),
  ('05', 4, '09:00', 'Knee pain follow-up', 'confirmed', 'clinic'),
  ('14', 4, '11:30', 'Follow-up visit', 'pending', 'online'),
  ('07', 5, '10:30', 'Back pain review', 'confirmed', 'online'),
  ('04', 6, '14:00', 'Migraine follow-up', 'pending', 'online'),
  ('01', 9, '09:30', 'Blood pressure check', 'confirmed', 'online')
) as v(pid, off, tm, reason, st, src),
(select (now() at time zone 'Asia/Kolkata')::date as d) t;

insert into public.notifications (type, title, message, appointment_id, is_read, created_at)
select 'confirmed', 'Appointment confirmed',
       p.full_name || ' is confirmed for ' || to_char(a.appointment_date, 'Dy, DD Mon YYYY') || ' at ' || to_char(a.appointment_time, 'HH12:MI AM'),
       a.id, true, now() - interval '1 day'
from public.appointments a join public.patients p on p.id = a.patient_id
where a.status = 'confirmed' and a.appointment_date > (now() at time zone 'Asia/Kolkata')::date
order by a.appointment_date limit 3;

insert into public.notifications (type, title, message, appointment_id, is_read, created_at)
select 'cancelled', 'Appointment cancelled',
       p.full_name || '''s appointment on ' || to_char(a.appointment_date, 'Dy, DD Mon YYYY') || ' at ' || to_char(a.appointment_time, 'HH12:MI AM') || ' was cancelled',
       a.id, false, now() - interval '20 hours'
from public.appointments a join public.patients p on p.id = a.patient_id
where a.status = 'cancelled' order by a.appointment_date desc limit 2;