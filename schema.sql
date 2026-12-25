-- =========================================================
-- SpotShare Database Schema for Supabase (PostgreSQL)
-- Run this entire script once in:
-- Supabase Dashboard -> SQL Editor -> New query -> Run
-- =========================================================

-- 1. PARKING SPACES TABLE
create table if not exists public.spaces (
  id text primary key default (gen_random_uuid()::text),
  host_id uuid references auth.users(id) on delete set null,
  title text not null,
  location text not null,
  neighborhood text not null,
  type text not null,
  host_kind text not null default 'Homeowner',
  host_name text not null default 'SpotShare Host',
  hourly_price integer not null check (hourly_price >= 1),
  daily_price integer not null check (daily_price >= 1),
  available_times text not null,
  covered boolean not null default false,
  ev_charging boolean not null default false,
  rating numeric(2,1) not null default 5.0,
  reviews integer not null default 0,
  vehicle_size text not null default 'Standard passenger cars & SUVs',
  access_notes text not null default '',
  nearby_landmark text not null default '',
  lat double precision not null,
  lng double precision not null,
  features text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 2. BOOKINGS TABLE
create table if not exists public.bookings (
  id text primary key default (gen_random_uuid()::text),
  space_id text not null references public.spaces(id) on delete cascade,
  driver_id uuid not null references auth.users(id) on delete cascade,
  space_title text not null,
  type text not null,
  neighborhood text not null,
  booking_date date not null,
  start_time text not null,
  end_time text not null,
  hours integer not null check (hours >= 1),
  total_price integer not null check (total_price >= 1),
  created_at timestamptz not null default now()
);

-- 3. FAVORITES (SAVED SPACES) TABLE
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id text not null references public.spaces(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, space_id)
);

-- 4. ROW LEVEL SECURITY (RLS)
alter table public.spaces enable row level security;
alter table public.bookings enable row level security;
alter table public.favorites enable row level security;

-- Spaces: anyone can browse; signed-in hosts can create/edit/delete their own
drop policy if exists "Public can view spaces" on public.spaces;
create policy "Public can view spaces"
  on public.spaces for select
  using (true);

drop policy if exists "Authenticated hosts can insert spaces" on public.spaces;
create policy "Authenticated hosts can insert spaces"
  on public.spaces for insert
  to authenticated
  with check (auth.uid() = host_id);

drop policy if exists "Hosts can delete own spaces" on public.spaces;
create policy "Hosts can delete own spaces"
  on public.spaces for delete
  to authenticated
  using (auth.uid() = host_id);

-- Bookings: drivers can only view, create, and cancel their own bookings
drop policy if exists "Drivers view own bookings" on public.bookings;
create policy "Drivers view own bookings"
  on public.bookings for select
  to authenticated
  using (auth.uid() = driver_id);

drop policy if exists "Drivers insert own bookings" on public.bookings;
create policy "Drivers insert own bookings"
  on public.bookings for insert
  to authenticated
  with check (auth.uid() = driver_id);

drop policy if exists "Drivers delete own bookings" on public.bookings;
create policy "Drivers delete own bookings"
  on public.bookings for delete
  to authenticated
  using (auth.uid() = driver_id);

-- Favorites: users manage only their own saved spaces
drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites"
  on public.favorites for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. SAFE CONFLICT CHECK HELPER (returns booked time ranges without exposing driver IDs)
create or replace function public.get_space_booked_slots(p_date date)
returns table (
  space_id text,
  booking_date date,
  start_time text,
  end_time text
)
language sql
security definer
set search_path = public
as $$
  select space_id, booking_date, start_time, end_time
  from public.bookings
  where booking_date = p_date;
$$;

grant execute on function public.get_space_booked_slots(date) to anon, authenticated;

-- 6. SEED SAMPLE PARKING SPACES (safe to re-run)
insert into public.spaces (
  id, host_id, title, location, neighborhood, type, host_kind, host_name,
  hourly_price, daily_price, available_times, covered, ev_charging,
  rating, reviews, vehicle_size, access_notes, nearby_landmark, lat, lng, features
) values
  (
    'space-1', null, 'Shaded Driveway on Maple Ave', 'Downtown • 3 min walk to City Hall', 'Downtown',
    'Home Driveway', 'Homeowner', 'Maya R.', 4, 22, 'Mon–Fri • 7:30 AM – 6:30 PM', false, false,
    4.9, 34, 'Compact, Sedan, or Mid-size SUV',
    'Pull into the left lane of the driveway beside the maple tree. Motion light turns on automatically at dusk.',
    '3 min walk to City Hall • 5 min walk to Central Library', 45.5155, -122.6793,
    array['Fits SUV', 'Well-lit', 'Easy pull-in']
  ),
  (
    'space-2', null, 'The Meridian Resident Garage Bay #14', 'Midtown • 2 blocks from Metro Station', 'Midtown',
    'Apartment Garage', 'Apartment Building', 'Meridian Leasing', 7, 32, 'Daily • 24/7 Gate Access', true, true,
    4.8, 51, 'Sedans & SUVs up to 6''10" height',
    'Enter from 4th St ramp. Use the keypad gate code shown in your booking pass and park in marked stall #14.',
    '2 min walk to Midtown Metro • 4 min walk to Arts District', 45.5236, -122.6838,
    array['Covered', 'Level 2 EV', 'Keyless gate']
  ),
  (
    'space-3', null, 'Harborview Tech Plaza — Evening & Weekend', 'Tech Park • Next to Innovation Center', 'Tech Park',
    'Office Lot', 'Office Building', 'Harborview Property Mgmt', 5, 20, 'Weeknights 5 PM–11 PM • Weekends All Day', false, true,
    4.7, 28, 'All passenger vehicles & large SUVs',
    'Open surface lot off Harbor Blvd. Park in any green-striped visitor stall near the EV charging island.',
    '1 min walk to Innovation Center • 6 min walk to Harbor Walk', 45.5272, -122.6615,
    array['Level 2 EV', 'Security patrol', 'Wide bays']
  ),
  (
    'space-4', null, 'Westfield Mall North Deck — Level 2', 'Westfield • Direct food court elevator', 'Westfield',
    'Mall Parking', 'Shopping Mall', 'Westfield Parking Team', 6, 24, 'Daily • 6:00 AM – 11:30 PM', true, true,
    4.6, 89, 'Standard vehicles up to 7''0" height',
    'Enter via North Deck ramp, follow signs to Level 2 Orange Zone. Direct elevator access to shops and transit.',
    'Inside Westfield Mall • 3 min walk to Express Bus Hub', 45.5194, -122.6728,
    array['Covered', 'EV Fast Charge', 'Elevator access']
  ),
  (
    'space-5', null, 'Covered Carport off Cedar Street', 'Midtown • 5 min walk to Civic Theater', 'Midtown',
    'Home Driveway', 'Homeowner', 'Arthur & Mei', 5, 25, 'Daily • 8:00 AM – 10:00 PM', true, false,
    5.0, 19, 'Compact to Mid-size SUV (up to 6''8")',
    'Private side-alley carport behind the brick duplex. Look for the teal SpotShare sign on the post.',
    '5 min walk to Civic Theater • 4 min walk to Cedar Cafe Row', 45.5218, -122.6762,
    array['Covered', 'Quiet street', 'Private entry']
  ),
  (
    'space-6', null, 'Elmwood Commons Visitor Garage', 'Downtown • Near Financial District', 'Downtown',
    'Apartment Garage', 'Apartment Building', 'Elmwood Residential', 9, 38, 'Mon–Sat • 6:00 AM – 10:00 PM', true, false,
    4.7, 42, 'All cars & SUVs up to 7''2" height',
    'Check in at the lobby kiosk or scan your pass at the Elm St garage barrier.',
    '2 min walk to Financial Plaza • 5 min walk to Union Station', 45.5122, -122.6815,
    array['Covered', '24/7 Cameras', 'Height 7''2"']
  ),
  (
    'space-7', null, 'Oakridge Commerce Center Lot B', 'Tech Park • 4 min walk to Medical Campus', 'Tech Park',
    'Office Lot', 'Office Building', 'Oakridge Commercial', 4, 18, 'Mon–Fri • 6:30 AM – 8:00 PM', false, false,
    4.5, 23, 'Any standard car, SUV, or minivan',
    'Enter Lot B from Oakridge Way. Any numbered spot 20–45 is reserved for SpotShare drivers.',
    '4 min walk to Medical Campus • 2 min walk to Greenway Trail', 45.5295, -122.6658,
    array['Step-free access', 'Attendant booth', 'Budget pick']
  ),
  (
    'space-8', null, 'Rivergate Mall Overflow Covered Bays', 'Downtown • Near Stadium & Waterfront', 'Downtown',
    'Mall Parking', 'Shopping Mall', 'Rivergate Retail Group', 8, 30, 'Daily • 7:00 AM – 12:00 AM', true, true,
    4.8, 64, 'Cars & SUVs up to 6''11" height',
    'Enter Rivergate Garage P1 via Waterfront Ave. Dedicated EV and covered bays near Stairwell C.',
    '4 min walk to Waterfront Park • 6 min walk to City Stadium', 45.5138, -122.6712,
    array['Covered', 'EV Charging', 'Event-friendly']
  )
on conflict (id) do nothing;
