-- Migration script for Multi-User Support

-- 1. Update user_settings
-- Drop the single-user policy
drop policy if exists "Allow public read-write" on user_settings;

-- Add user_id column
alter table user_settings add column if not exists user_id uuid references auth.users(id);

-- Make user_id unique so one user has one settings row
alter table user_settings add constraint user_settings_user_id_key unique (user_id);

-- Update RLS policies for user_settings
create policy "Users can view their own settings" on user_settings
  for select using (auth.uid() = user_id);

create policy "Users can insert their own settings" on user_settings
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own settings" on user_settings
  for update using (auth.uid() = user_id);


-- 2. Update wishlist_items
drop policy if exists "Allow public read-write" on wishlist_items;

alter table wishlist_items add column if not exists user_id uuid references auth.users(id);

create policy "Users can view their own wishlist items" on wishlist_items
  for select using (auth.uid() = user_id);

create policy "Users can insert their own wishlist items" on wishlist_items
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own wishlist items" on wishlist_items
  for update using (auth.uid() = user_id);

create policy "Users can delete their own wishlist items" on wishlist_items
  for delete using (auth.uid() = user_id);


-- 3. Update work_records
drop policy if exists "Allow public read-write" on work_records;

-- Since date was primary key, we might need to change it to (user_id, date) 
-- to allow different users to have records for the same date.
alter table work_records drop constraint if exists work_records_pkey;
alter table work_records add column if not exists user_id uuid references auth.users(id);
alter table work_records add primary key (user_id, date);

create policy "Users can view their own work records" on work_records
  for select using (auth.uid() = user_id);

create policy "Users can insert their own work records" on work_records
  for insert with check (auth.uid() = user_id);

create policy "Users can update their own work records" on work_records
  for update using (auth.uid() = user_id);

create policy "Users can delete their own work records" on work_records
  for delete using (auth.uid() = user_id);
