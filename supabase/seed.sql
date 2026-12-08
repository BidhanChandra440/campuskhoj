-- =============================================================================
-- CampusKhoj — seed data (reference tables only)
-- No users, no listings, no contact details. Safe to run on a fresh database.
-- Run automatically by `supabase db reset` (local) — review before using anywhere else.
-- =============================================================================

insert into public.areas (slug, name, name_bn, sort_order) values
  ('mirpur',      'Mirpur',      'মিরপুর',       1),
  ('dhanmondi',   'Dhanmondi',   'ধানমন্ডি',      2),
  ('mohammadpur', 'Mohammadpur', 'মোহাম্মদপুর',   3),
  ('uttara',      'Uttara',      'উত্তরা',        4),
  ('badda',       'Badda',       'বাড্ডা',        5),
  ('farmgate',    'Farmgate',    'ফার্মগেট',      6),
  ('bashundhara', 'Bashundhara', 'বসুন্ধরা',      7)
on conflict (slug) do nothing;

insert into public.categories (slug, name, name_bn, description, icon, sort_order) values
  ('accommodation',    'Accommodation',    'থাকার ব্যবস্থা',  'Mess, hostels, rooms and sublets near your campus.', '🏠', 1),
  ('tutors',           'Tutors',           'টিউটর',          'Find a tutor or find tuition work as a student.',    '📚', 2),
  ('student-services', 'Student Services', 'স্টুডেন্ট সার্ভিস', 'Printing, internet, transport and laptop repair.',   '🛠️', 3)
on conflict (slug) do nothing;

insert into public.subcategories (category_id, slug, name, icon, sort_order)
select c.id, v.slug, v.name, v.icon, v.sort_order
from (values
  ('accommodation',    'student-mess',      'Student Mess',               '🍛', 1),
  ('accommodation',    'hostel',            'Hostel',                     '🏢', 2),
  ('accommodation',    'room-rent',         'Room Rent',                  '🛏️', 3),
  ('accommodation',    'sublet',            'Sublet',                     '🔑', 4),
  ('tutors',           'home-tutor',        'Home Tutor',                 '👩‍🏫', 1),
  ('tutors',           'online-tutor',      'Online Tutor',               '💻', 2),
  ('tutors',           'tuition-jobs',      'Tuition Jobs',               '📝', 3),
  ('student-services', 'printing-photocopy','Printing & Photocopy',       '🖨️', 1),
  ('student-services', 'internet-services', 'Internet Services',          '📶', 2),
  ('student-services', 'student-transport', 'Student Transport',          '🚌', 3),
  ('student-services', 'laptop-computer',   'Laptop & Computer Services', '🔧', 4)
) as v(category_slug, slug, name, icon, sort_order)
join public.categories c on c.slug = v.category_slug
on conflict (slug) do nothing;

-- Universities: names only. area_id is set only where the campus is in one of
-- the seeded areas; verify and extend this list before launch.
insert into public.universities (slug, name, short_name, area_id)
select v.slug, v.name, v.short_name, a.id
from (values
  ('university-of-dhaka',  'University of Dhaka',                                  'DU',   null),
  ('buet',                 'Bangladesh University of Engineering and Technology',  'BUET', null),
  ('north-south-university','North South University',                              'NSU',  'bashundhara'),
  ('brac-university',      'BRAC University',                                      'BRACU','badda'),
  ('iub',                  'Independent University, Bangladesh',                   'IUB',  'bashundhara'),
  ('ulab',                 'University of Liberal Arts Bangladesh',                'ULAB', 'mohammadpur'),
  ('east-west-university', 'East West University',                                 'EWU',  null),
  ('aiub',                 'American International University-Bangladesh',         'AIUB', null),
  ('daffodil-international-university', 'Daffodil International University',     'DIU',  null)
) as v(slug, name, short_name, area_slug)
left join public.areas a on a.slug = v.area_slug
on conflict (slug) do nothing;
