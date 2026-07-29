insert into public.businesses (
  id,
  name,
  slug,
  phone,
  email,
  address,
  timezone,
  is_active
)
values (
  '11111111-1111-4111-8111-111111111111',
  'מאסטר-תור — מתן אלון',
  'mastertor',
  '*1234',
  'nadavb234@gmail.com',
  'נדב מרום, ישראל',
  'Asia/Jerusalem',
  true
)
on conflict (id) do update set
  name = excluded.name,
  phone = excluded.phone,
  email = excluded.email,
  address = excluded.address,
  timezone = excluded.timezone,
  is_active = excluded.is_active;

insert into public.branches (
  id,
  business_id,
  name,
  phone,
  email,
  address,
  timezone,
  is_active
)
values (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'הסניף הראשי',
  '*1234',
  'nadavb234@gmail.com',
  'נדב מרום, ישראל',
  'Asia/Jerusalem',
  true
)
on conflict (id) do update set
  name = excluded.name,
  phone = excluded.phone,
  email = excluded.email,
  address = excluded.address,
  timezone = excluded.timezone,
  is_active = excluded.is_active;

insert into public.booking_settings (
  branch_id,
  timezone,
  slot_interval_minutes,
  min_advance_minutes,
  max_advance_days,
  cancellation_notice_hours,
  allow_guest_booking
)
values (
  '22222222-2222-4222-8222-222222222222',
  'Asia/Jerusalem',
  30,
  30,
  60,
  12,
  true
)
on conflict (branch_id) do update set
  timezone = excluded.timezone,
  slot_interval_minutes = excluded.slot_interval_minutes,
  min_advance_minutes = excluded.min_advance_minutes,
  max_advance_days = excluded.max_advance_days,
  cancellation_notice_hours = excluded.cancellation_notice_hours,
  allow_guest_booking = excluded.allow_guest_booking;

insert into public.staff_profiles (
  id,
  business_id,
  display_name,
  bio,
  avatar_url,
  is_active,
  is_bookable,
  sort_order
)
values
  (
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111',
    'מתן אלון',
    'מעצב שיער ומנהל המספרה',
    null,
    true,
    true,
    1
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '11111111-1111-4111-8111-111111111111',
    'נאור עזרן',
    'מעצב שיער',
    null,
    true,
    true,
    2
  )
on conflict (id) do update set
  display_name = excluded.display_name,
  bio = excluded.bio,
  is_active = excluded.is_active,
  is_bookable = excluded.is_bookable,
  sort_order = excluded.sort_order;

insert into public.service_categories (
  id,
  business_id,
  name,
  slug,
  audience,
  sort_order,
  is_active
)
values
  (
    '50000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'גברים',
    'men',
    'male',
    1,
    true
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'נשים',
    'women',
    'female',
    2,
    true
  )
on conflict (id) do update set
  name = excluded.name,
  audience = excluded.audience,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.services (
  id,
  business_id,
  category_id,
  name,
  description,
  price_agorot,
  duration_minutes,
  sort_order,
  is_active
)
values
  (
    '60000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '50000000-0000-4000-8000-000000000001',
    'תספורת מבוגר',
    'תספורת גברים מקצועית',
    10000,
    30,
    1,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '50000000-0000-4000-8000-000000000001',
    'תספורת ילד',
    'תספורת ילדים',
    8000,
    25,
    2,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000101',
    '11111111-1111-4111-8111-111111111111',
    '50000000-0000-4000-8000-000000000002',
    'תספורת ועיצוב קצוות',
    'חפיפה מפנקת, מסכה טיפולית, תספורת ועיצוב קצוות',
    18000,
    50,
    1,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000102',
    '11111111-1111-4111-8111-111111111111',
    '50000000-0000-4000-8000-000000000002',
    'צבע או גוונים מעוצבים',
    'צביעת שורש, הבזקי אור, בליאג׳ בהתאמה אישית',
    25000,
    90,
    2,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000103',
    '11111111-1111-4111-8111-111111111111',
    '50000000-0000-4000-8000-000000000002',
    'פן פרימיום ועיצוב מלא',
    'חפיפה איכותית, ייבוש מקצועי ופן חלק או מוברש',
    10000,
    40,
    3,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000104',
    '11111111-1111-4111-8111-111111111111',
    '50000000-0000-4000-8000-000000000002',
    'טיפול שיקום והזנה עמוקה',
    'שיקום סיב השערה באמפולות לחויות וסגירת קצוות',
    22000,
    65,
    4,
    true
  )
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  price_agorot = excluded.price_agorot,
  duration_minutes = excluded.duration_minutes,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.staff_services (staff_id, service_id, is_active)
select staff.id, service.id, true
from public.staff_profiles staff
cross join public.services service
where staff.business_id = '11111111-1111-4111-8111-111111111111'
  and service.business_id = staff.business_id
on conflict (staff_id, service_id)
do update set is_active = excluded.is_active;

insert into public.service_option_groups (
  service_id,
  name,
  slug,
  is_required,
  min_selected,
  max_selected,
  sort_order
)
select service.id, option_group.name, option_group.slug, true, 1, 1, option_group.sort_order
from public.services service
cross join (
  values
    ('סוג שיער', 'hair-type', 1),
    ('אורך שיער', 'hair-length', 2)
) as option_group(name, slug, sort_order)
where service.category_id = '50000000-0000-4000-8000-000000000002'
on conflict (service_id, slug) do update set
  name = excluded.name,
  is_required = excluded.is_required,
  min_selected = excluded.min_selected,
  max_selected = excluded.max_selected,
  sort_order = excluded.sort_order;

insert into public.service_options (
  group_id,
  name,
  slug,
  price_delta_agorot,
  duration_delta_minutes,
  sort_order,
  is_active
)
select
  option_group.id,
  option_value.name,
  option_value.slug,
  option_value.price_delta_agorot,
  option_value.duration_delta_minutes,
  option_value.sort_order,
  true
from public.service_option_groups option_group
cross join (
  values
    ('חלק / גלי', 'straight', 0, 0, 1),
    ('מתולתל / אפרו', 'curly', 0, 0, 2)
) as option_value(name, slug, price_delta_agorot, duration_delta_minutes, sort_order)
where option_group.slug = 'hair-type'
on conflict (group_id, slug) do update set
  name = excluded.name,
  price_delta_agorot = excluded.price_delta_agorot,
  duration_delta_minutes = excluded.duration_delta_minutes,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.service_options (
  group_id,
  name,
  slug,
  price_delta_agorot,
  duration_delta_minutes,
  sort_order,
  is_active
)
select
  option_group.id,
  option_value.name,
  option_value.slug,
  option_value.price_delta_agorot,
  option_value.duration_delta_minutes,
  option_value.sort_order,
  true
from public.service_option_groups option_group
cross join (
  values
    ('קצר', 'short', 0, 0, 1),
    ('עד הכתפיים', 'medium', 3000, 15, 2),
    ('ארוך / שופע', 'long', 6000, 30, 3)
) as option_value(name, slug, price_delta_agorot, duration_delta_minutes, sort_order)
where option_group.slug = 'hair-length'
on conflict (group_id, slug) do update set
  name = excluded.name,
  price_delta_agorot = excluded.price_delta_agorot,
  duration_delta_minutes = excluded.duration_delta_minutes,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

insert into public.staff_working_hours (
  staff_id,
  branch_id,
  weekday,
  starts_at,
  ends_at,
  is_active
)
select
  staff.id,
  '22222222-2222-4222-8222-222222222222',
  working_day.weekday,
  working_day.starts_at,
  working_day.ends_at,
  true
from public.staff_profiles staff
cross join (
  values
    (0, '09:00'::time, '20:00'::time),
    (1, '09:00'::time, '20:00'::time),
    (2, '09:00'::time, '20:00'::time),
    (3, '09:00'::time, '20:00'::time),
    (4, '09:00'::time, '20:00'::time),
    (5, '09:00'::time, '14:00'::time)
) as working_day(weekday, starts_at, ends_at)
where staff.business_id = '11111111-1111-4111-8111-111111111111'
on conflict (staff_id, branch_id, weekday)
do update set
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  is_active = excluded.is_active;
