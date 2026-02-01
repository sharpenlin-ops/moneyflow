-- Create tables for MoneyFlow App

-- 1. User Settings Table
create table if not exists user_settings (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  salary_type text not null default 'annual', -- 'annual' | 'monthly'
  salary_amount numeric not null default 0,
  weekly_hours numeric not null default 40,
  work_days_per_week numeric not null default 5,
  start_time_hour numeric not null default 9,
  currency_symbol text not null default '¥',
  daily_goal_type text not null default 'hours', -- 'earnings' | 'hours'
  daily_goal_value numeric not null default 8,
  privacy_mode boolean not null default false,
  carry_over_amount numeric not null default 0
);

-- Insert default settings row if not exists (Single User Mode)
insert into user_settings (id, salary_amount)
select '00000000-0000-0000-0000-000000000000', 120000
where not exists (select 1 from user_settings);


-- 2. Wishlist Items Table
create table if not exists wishlist_items (
  id text primary key, -- Keeping string ID from frontend (Date.now()) or use uuid
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  name text not null,
  price numeric not null default 0,
  priority text not null default 'medium', -- 'high' | 'medium' | 'low'
  completed boolean not null default false,
  celebrated boolean not null default false,
  sort_order numeric not null default 0,
  completed_at numeric -- Timestamp number or null
);


-- 3. Work Records Table
create table if not exists work_records (
  date text primary key, -- 'YYYY-MM-DD'
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  start_time numeric not null, -- Timestamp
  end_time numeric, -- Timestamp or null
  overtime_logs jsonb default '[]'::jsonb, -- Array of objects
  actual_duration_hours numeric default 0,
  daily_wage_fixed numeric default 0,
  real_hourly_rate numeric default 0,
  is_standard_met boolean default false
);

-- Enable Row Level Security (RLS) - Optional for now as we use backend service key, 
-- but good practice. For now we leave it open or standard.
alter table user_settings enable row level security;
alter table wishlist_items enable row level security;
alter table work_records enable row level security;

-- Policies (Public access for simplicity in this demo, usually should be auth-based)
create policy "Allow public read-write" on user_settings for all using (true) with check (true);
create policy "Allow public read-write" on wishlist_items for all using (true) with check (true);
create policy "Allow public read-write" on work_records for all using (true) with check (true);
