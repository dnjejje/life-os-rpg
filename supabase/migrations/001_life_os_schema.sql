create extension if not exists pgcrypto;

do $$
begin
  create type public.difficulty_level as enum ('trivial', 'standard', 'demanding', 'heroic');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.task_status as enum ('active', 'completed', 'archived');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.goal_period as enum ('weekly', 'monthly');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.friendship_status as enum ('pending', 'accepted', 'blocked');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.guild_role as enum ('owner', 'officer', 'member');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.theme_id as enum ('premium_minimal', 'luxury_dark', 'solo_leveling', 'discipline', 'dopamine_clean');
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.app_language as enum ('fr', 'en', 'es');
exception when duplicate_object then null;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  display_name text,
  avatar_url text,
  bio text default '',
  theme public.theme_id not null default 'premium_minimal',
  language public.app_language not null default 'en',
  level integer not null default 1 check (level >= 1),
  total_xp integer not null default 0 check (total_xp >= 0),
  discipline_score numeric(5,2) not null default 50 check (discipline_score >= 0 and discipline_score <= 100),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  public_profile boolean not null default true,
  profile_accent text default '#9f6bff',
  dashboard_layout jsonb not null default '["daily_command","xp_progress","habit_matrix","discipline_score","weekly_chart","daily_objectives","social_rank"]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  color text not null default '#9f6bff',
  icon text not null default 'sparkles',
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 140),
  description text,
  difficulty public.difficulty_level not null default 'standard',
  category_id uuid references public.categories(id) on delete set null,
  deadline_at timestamptz,
  recurrence_rule jsonb,
  status public.task_status not null default 'active',
  xp_reward integer not null default 35,
  is_pinned boolean not null default false,
  archived_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_status_idx on public.tasks(user_id, status, deadline_at);

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

create table if not exists public.task_logs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  occurrence_date date not null default current_date,
  completed_at timestamptz not null default now(),
  xp_awarded integer not null default 0,
  unique(task_id, occurrence_date)
);

create index if not exists task_logs_user_date_idx on public.task_logs(user_id, occurrence_date desc);

create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 140),
  description text,
  category_id uuid references public.categories(id) on delete set null,
  schedule jsonb not null default '{"frequency":"daily"}'::jsonb,
  difficulty public.difficulty_level not null default 'standard',
  reminder_times text[] not null default '{}',
  target_count integer not null default 1 check (target_count between 1 and 20),
  base_xp integer not null default 18 check (base_xp between 1 and 150),
  penalty_xp integer not null default 6 check (penalty_xp between 0 and 30),
  streak_rule jsonb not null default '{"graceDays":0,"resetOnMiss":true}'::jsonb,
  is_important boolean not null default false,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists habits_user_idx on public.habits(user_id, archived_at);

create trigger habits_set_updated_at
before update on public.habits
for each row execute function public.set_updated_at();

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null default current_date,
  completed_count integer not null default 0,
  completed_at timestamptz,
  xp_awarded integer not null default 0,
  unique(habit_id, log_date)
);

create index if not exists habit_logs_user_date_idx on public.habit_logs(user_id, log_date desc);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  description text,
  period public.goal_period not null,
  difficulty public.difficulty_level not null default 'standard',
  starts_on date not null,
  ends_on date not null,
  target_value numeric(12,2) not null default 1 check (target_value > 0),
  current_value numeric(12,2) not null default 0 check (current_value >= 0),
  xp_reward integer not null default 120 check (xp_reward between 1 and 1000),
  is_pinned boolean not null default false,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists goals_user_period_idx on public.goals(user_id, period, starts_on desc);

create trigger goals_set_updated_at
before update on public.goals
for each row execute function public.set_updated_at();

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount between -500 and 2000),
  source_type text not null,
  source_id uuid,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists xp_events_user_created_idx on public.xp_events(user_id, created_at desc);

create table if not exists public.level_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  level integer not null,
  total_xp integer not null,
  reached_at timestamptz not null default now(),
  unique(user_id, level)
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  icon text not null default 'trophy',
  xp_reward integer not null default 0
);

create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique(user_id, achievement_id)
);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique(requester_id, addressee_id)
);

create trigger friendships_set_updated_at
before update on public.friendships
for each row execute function public.set_updated_at();

create table if not exists public.guilds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 60),
  description text,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  public_guild boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.guild_members (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references public.guilds(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.guild_role not null default 'member',
  joined_at timestamptz not null default now(),
  unique(guild_id, user_id)
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null default 'general' check (target_type in ('task','habit','goal','general')),
  target_id uuid,
  title text not null,
  body text,
  schedule jsonb not null default '{"type":"daily","at":"09:00"}'::jsonb,
  timezone text not null default 'UTC',
  next_fire_at timestamptz,
  sound boolean not null default true,
  vibration boolean not null default true,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reminders_due_idx on public.reminders(enabled, next_fire_at);

create trigger reminders_set_updated_at
before update on public.reminders
for each row execute function public.set_updated_at();

create table if not exists public.notification_events (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid references public.reminders(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  channel text not null default 'push',
  sent_at timestamptz not null default now(),
  delivery_status text not null default 'sent',
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.dashboard_widgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  widget_key text not null,
  position integer not null default 0,
  visible boolean not null default true,
  size text not null default 'wide' check (size in ('compact','wide','full')),
  config jsonb not null default '{}'::jsonb,
  unique(user_id, widget_key)
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  kind text not null check (kind in ('task','habit','routine')),
  payload jsonb not null,
  created_at timestamptz not null default now()
);

insert into public.achievements(code, title, description, icon, xp_reward)
values
  ('first_quest', 'First Quest Cleared', 'Complete your first daily quest.', 'check-circle', 0),
  ('first_habit', 'Ritual Initiated', 'Complete your first habit.', 'flame', 0),
  ('level_5', 'Level 5 Ascendant', 'Reach level 5 through steady progress.', 'sparkles', 0),
  ('streak_7', 'Seven-Day Lock', 'Hold a discipline streak for seven completions.', 'flame', 0),
  ('xp_5000', 'Momentum Engine', 'Earn 5,000 total XP.', 'zap', 0)
on conflict (code) do nothing;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
begin
  v_username := coalesce(
    nullif(regexp_replace(new.raw_user_meta_data->>'username', '[^a-zA-Z0-9_]', '', 'g'), ''),
    'hero_' || substr(replace(new.id::text, '-', ''), 1, 10)
  );
  v_username := lower(substr(v_username, 1, 24));

  if length(v_username) < 3 then
    v_username := 'hero_' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;

  if exists (select 1 from public.profiles where username = v_username) then
    v_username := 'hero_' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;

  insert into public.profiles(id, username, display_name, avatar_url)
  values (
    new.id,
    v_username,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.dashboard_widgets(user_id, widget_key, position, size)
  values
    (new.id, 'daily_command', 0, 'full'),
    (new.id, 'xp_progress', 1, 'wide'),
    (new.id, 'habit_matrix', 2, 'wide'),
    (new.id, 'discipline_score', 3, 'compact'),
    (new.id, 'weekly_chart', 4, 'full'),
    (new.id, 'daily_objectives', 5, 'wide'),
    (new.id, 'social_rank', 6, 'compact')
  on conflict (user_id, widget_key) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.xp_required_for_level(p_level integer)
returns integer
language plpgsql
immutable
as $$
begin
  if p_level <= 1 then
    return 0;
  end if;
  return round(140 * power(p_level - 1, 1.72))::integer;
end;
$$;

create or replace function public.level_from_xp(p_total_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_level integer := 1;
begin
  while p_total_xp >= public.xp_required_for_level(v_level + 1) loop
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

create or replace function public.difficulty_xp(p_difficulty public.difficulty_level)
returns integer
language sql
immutable
as $$
  select case p_difficulty
    when 'trivial' then 18
    when 'standard' then 35
    when 'demanding' then 60
    when 'heroic' then 95
    else 35
  end;
$$;

alter table public.profiles
  add column if not exists language public.app_language not null default 'en';

alter table public.habits
  add column if not exists difficulty public.difficulty_level not null default 'standard';

alter table public.goals
  add column if not exists difficulty public.difficulty_level not null default 'standard';

update public.dashboard_widgets
set widget_key = 'daily_objectives'
where widget_key = 'journal_prompt';

create or replace function public.habit_xp_for_difficulty(p_difficulty public.difficulty_level)
returns integer
language sql
immutable
as $$
  select round(public.difficulty_xp(p_difficulty) * 0.62)::integer;
$$;

create or replace function public.penalty_xp_for_difficulty(p_difficulty public.difficulty_level)
returns integer
language sql
immutable
as $$
  select case p_difficulty
    when 'trivial' then 2
    when 'standard' then 5
    when 'demanding' then 8
    when 'heroic' then 12
    else 5
  end;
$$;

create or replace function public.goal_xp_for_difficulty(
  p_difficulty public.difficulty_level,
  p_period public.goal_period
)
returns integer
language sql
immutable
as $$
  select round(public.difficulty_xp(p_difficulty) * case when p_period = 'monthly' then 5.2 else 2.1 end)::integer;
$$;

create or replace function public.set_task_reward_from_difficulty()
returns trigger
language plpgsql
as $$
begin
  new.xp_reward := public.difficulty_xp(new.difficulty);
  return new;
end;
$$;

create or replace function public.set_habit_reward_from_difficulty()
returns trigger
language plpgsql
as $$
begin
  new.base_xp := public.habit_xp_for_difficulty(new.difficulty);
  new.penalty_xp := public.penalty_xp_for_difficulty(new.difficulty);
  return new;
end;
$$;

create or replace function public.set_goal_reward_from_difficulty()
returns trigger
language plpgsql
as $$
begin
  new.xp_reward := public.goal_xp_for_difficulty(new.difficulty, new.period);
  return new;
end;
$$;

drop trigger if exists tasks_set_reward_from_difficulty on public.tasks;
create trigger tasks_set_reward_from_difficulty
before insert or update on public.tasks
for each row execute function public.set_task_reward_from_difficulty();

drop trigger if exists habits_set_reward_from_difficulty on public.habits;
create trigger habits_set_reward_from_difficulty
before insert or update on public.habits
for each row execute function public.set_habit_reward_from_difficulty();

drop trigger if exists goals_set_reward_from_difficulty on public.goals;
create trigger goals_set_reward_from_difficulty
before insert or update on public.goals
for each row execute function public.set_goal_reward_from_difficulty();

create or replace function public.protect_profile_progress_fields()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.progress_write', true) is distinct from 'on' then
    new.level := old.level;
    new.total_xp := old.total_xp;
    new.discipline_score := old.discipline_score;
    new.current_streak := old.current_streak;
    new.longest_streak := old.longest_streak;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_progress on public.profiles;
create trigger profiles_protect_progress
before update on public.profiles
for each row execute function public.protect_profile_progress_fields();

create or replace function public.protect_habit_streak_fields()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.progress_write', true) is distinct from 'on' then
    new.current_streak := old.current_streak;
    new.longest_streak := old.longest_streak;
  end if;
  return new;
end;
$$;

drop trigger if exists habits_protect_streak on public.habits;
create trigger habits_protect_streak
before update on public.habits
for each row execute function public.protect_habit_streak_fields();

create or replace function public.award_xp(
  p_user_id uuid,
  p_amount integer,
  p_source_type text,
  p_source_id uuid,
  p_reason text,
  p_metadata jsonb default '{}'::jsonb
)
returns public.xp_events
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.xp_events;
  v_old_level integer;
  v_new_total integer;
  v_new_level integer;
  v_delta_score numeric;
begin
  if auth.uid() is not null and p_user_id <> auth.uid() then
    raise exception 'Cannot award XP for another user.';
  end if;

  if p_amount = 0 then
    raise exception 'XP amount must not be zero.';
  end if;

  select level into v_old_level from public.profiles where id = p_user_id for update;
  if v_old_level is null then
    raise exception 'Profile not found.';
  end if;

  insert into public.xp_events(user_id, amount, source_type, source_id, reason, metadata)
  values (p_user_id, p_amount, p_source_type, p_source_id, p_reason, coalesce(p_metadata, '{}'::jsonb))
  returning * into v_event;

  select greatest(0, total_xp + p_amount) into v_new_total
  from public.profiles
  where id = p_user_id;

  v_new_level := public.level_from_xp(v_new_total);
  v_delta_score := case when p_amount > 0 then least(2.25, p_amount / 75.0) else greatest(-2.0, p_amount / 45.0) end;

  perform set_config('app.progress_write', 'on', true);
  update public.profiles
  set
    total_xp = v_new_total,
    level = v_new_level,
    discipline_score = least(100, greatest(0, discipline_score + v_delta_score))
  where id = p_user_id;
  perform set_config('app.progress_write', 'off', true);

  if v_new_level > v_old_level then
    insert into public.level_history(user_id, level, total_xp)
    select p_user_id, generated_level, v_new_total
    from generate_series(v_old_level + 1, v_new_level) as generated_level
    on conflict (user_id, level) do nothing;
  end if;

  perform public.check_achievements(p_user_id);
  return v_event;
end;
$$;

create or replace function public.is_rule_scheduled(p_rule jsonb, p_date date)
returns boolean
language plpgsql
stable
as $$
declare
  v_frequency text := coalesce(p_rule->>'frequency', 'daily');
  v_day integer := extract(dow from p_date)::integer;
  v_month_day integer := extract(day from p_date)::integer;
begin
  if v_frequency in ('none', 'daily') then
    return true;
  end if;

  if v_frequency in ('weekly', 'custom') then
    if jsonb_typeof(p_rule->'days') is distinct from 'array' then
      return true;
    end if;
    return exists (
      select 1
      from jsonb_array_elements_text(p_rule->'days') as days(day_value)
      where day_value::integer = v_day
    );
  end if;

  if v_frequency = 'monthly' then
    if jsonb_typeof(p_rule->'days') is distinct from 'array' then
      return v_month_day = 1;
    end if;
    return exists (
      select 1
      from jsonb_array_elements_text(p_rule->'days') as days(day_value)
      where day_value::integer = v_month_day
    );
  end if;

  return true;
end;
$$;

create or replace function public.calculate_habit_streak(p_habit_id uuid, p_until date)
returns integer
language plpgsql
stable
as $$
declare
  v_streak integer := 0;
  v_date date := p_until;
  v_target integer;
  v_schedule jsonb;
  v_completed boolean;
begin
  select target_count, schedule into v_target, v_schedule
  from public.habits
  where id = p_habit_id;

  if v_target is null then
    return 0;
  end if;

  while v_date >= p_until - 730 loop
    if public.is_rule_scheduled(v_schedule, v_date) then
      select exists (
        select 1
        from public.habit_logs
        where habit_id = p_habit_id
          and log_date = v_date
          and completed_count >= v_target
          and completed_at is not null
      ) into v_completed;

      if not v_completed then
        exit;
      end if;

      v_streak := v_streak + 1;
    end if;

    v_date := v_date - 1;
  end loop;

  return v_streak;
end;
$$;

create or replace function public.complete_task(p_task_id uuid, p_occurrence_date date default current_date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task public.tasks;
  v_existing public.task_logs;
  v_amount integer;
  v_event public.xp_events;
begin
  select * into v_task
  from public.tasks
  where id = p_task_id
    and user_id = auth.uid()
    and status = 'active'
    and archived_at is null;

  if v_task.id is null then
    raise exception 'Task not found.';
  end if;

  select * into v_existing
  from public.task_logs
  where task_id = p_task_id and occurrence_date = p_occurrence_date;

  if v_existing.id is not null then
    return jsonb_build_object('alreadyCompleted', true, 'xpAwarded', v_existing.xp_awarded);
  end if;

  v_amount := public.difficulty_xp(v_task.difficulty);

  if v_task.deadline_at is not null and v_task.deadline_at < now() then
    v_amount := greatest(8, v_amount - 10);
  end if;

  insert into public.task_logs(task_id, user_id, occurrence_date, xp_awarded)
  values (p_task_id, auth.uid(), p_occurrence_date, v_amount);

  if v_task.recurrence_rule is null or coalesce(v_task.recurrence_rule->>'frequency', 'none') = 'none' then
    update public.tasks
    set status = 'completed', completed_at = now(), xp_reward = v_amount
    where id = p_task_id;
  else
    update public.tasks
    set xp_reward = v_amount
    where id = p_task_id;
  end if;

  select * into v_event
  from public.award_xp(auth.uid(), v_amount, 'task', p_task_id, 'Quest completed', jsonb_build_object('difficulty', v_task.difficulty, 'occurrenceDate', p_occurrence_date));

  return jsonb_build_object('alreadyCompleted', false, 'xpAwarded', v_amount, 'eventId', v_event.id);
end;
$$;

create or replace function public.complete_habit(p_habit_id uuid, p_log_date date default current_date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_habit public.habits;
  v_log public.habit_logs;
  v_new_count integer;
  v_amount integer := 0;
  v_streak integer := 0;
  v_bonus integer := 0;
  v_event public.xp_events;
begin
  select * into v_habit
  from public.habits
  where id = p_habit_id
    and user_id = auth.uid()
    and archived_at is null;

  if v_habit.id is null then
    raise exception 'Habit not found.';
  end if;

  select * into v_log
  from public.habit_logs
  where habit_id = p_habit_id and log_date = p_log_date
  for update;

  if v_log.completed_at is not null and v_log.completed_count >= v_habit.target_count then
    return jsonb_build_object('alreadyCompleted', true, 'xpAwarded', v_log.xp_awarded, 'streak', v_habit.current_streak);
  end if;

  v_new_count := coalesce(v_log.completed_count, 0) + 1;

  if v_log.id is null then
    insert into public.habit_logs(habit_id, user_id, log_date, completed_count)
    values (p_habit_id, auth.uid(), p_log_date, v_new_count)
    returning * into v_log;
  else
    update public.habit_logs
    set completed_count = v_new_count
    where id = v_log.id
    returning * into v_log;
  end if;

  if v_new_count >= v_habit.target_count then
    v_streak := public.calculate_habit_streak(p_habit_id, p_log_date - 1) + 1;
    v_bonus := least(25, floor(v_streak / 3.0)::integer * 5);
    v_amount := public.habit_xp_for_difficulty(v_habit.difficulty) + v_bonus;

    update public.habit_logs
    set completed_at = now(), xp_awarded = v_amount
    where id = v_log.id;

    perform set_config('app.progress_write', 'on', true);
    update public.habits
    set current_streak = v_streak, longest_streak = greatest(longest_streak, v_streak)
    where id = p_habit_id;

    update public.profiles
    set current_streak = greatest(current_streak, v_streak), longest_streak = greatest(longest_streak, v_streak)
    where id = auth.uid();
    perform set_config('app.progress_write', 'off', true);

    select * into v_event
    from public.award_xp(auth.uid(), v_amount, 'habit', p_habit_id, 'Habit completed', jsonb_build_object('streak', v_streak, 'bonus', v_bonus, 'logDate', p_log_date, 'difficulty', v_habit.difficulty));

    return jsonb_build_object('completed', true, 'xpAwarded', v_amount, 'streak', v_streak, 'eventId', v_event.id);
  end if;

  return jsonb_build_object('completed', false, 'progress', v_new_count, 'target', v_habit.target_count);
end;
$$;

create or replace function public.complete_goal(p_goal_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_goal public.goals;
  v_event public.xp_events;
  v_amount integer;
begin
  select * into v_goal
  from public.goals
  where id = p_goal_id
    and user_id = auth.uid()
    and archived_at is null
  for update;

  if v_goal.id is null then
    raise exception 'Goal not found.';
  end if;

  v_amount := public.goal_xp_for_difficulty(v_goal.difficulty, v_goal.period);

  if v_goal.completed_at is not null then
    return jsonb_build_object('alreadyCompleted', true, 'xpAwarded', v_amount);
  end if;

  update public.goals
  set completed_at = now(), current_value = greatest(current_value, target_value), xp_reward = v_amount
  where id = p_goal_id;

  select * into v_event
  from public.award_xp(auth.uid(), v_amount, 'goal', p_goal_id, initcap(v_goal.period::text) || ' goal completed', jsonb_build_object('period', v_goal.period, 'difficulty', v_goal.difficulty));

  return jsonb_build_object('alreadyCompleted', false, 'xpAwarded', v_amount, 'eventId', v_event.id);
end;
$$;

create or replace function public.apply_daily_review(p_review_date date default current_date - 1)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_habit public.habits;
  v_task public.tasks;
  v_penalty integer;
  v_count integer := 0;
begin
  for v_habit in
    select *
    from public.habits
    where user_id = auth.uid()
      and archived_at is null
      and is_important = true
      and public.is_rule_scheduled(schedule, p_review_date)
  loop
    if not exists (
      select 1
      from public.habit_logs
      where habit_id = v_habit.id
        and log_date = p_review_date
        and completed_at is not null
    )
    and not exists (
      select 1
      from public.xp_events
      where user_id = auth.uid()
        and source_type = 'habit_penalty'
        and source_id = v_habit.id
        and metadata->>'date' = p_review_date::text
    ) then
      v_penalty := -least(15, greatest(1, public.penalty_xp_for_difficulty(v_habit.difficulty)));
      perform public.award_xp(auth.uid(), v_penalty, 'habit_penalty', v_habit.id, 'Missed important habit', jsonb_build_object('date', p_review_date));
      v_count := v_count + 1;

      if coalesce((v_habit.streak_rule->>'resetOnMiss')::boolean, true) then
        perform set_config('app.progress_write', 'on', true);
        update public.habits set current_streak = 0 where id = v_habit.id;
        perform set_config('app.progress_write', 'off', true);
      end if;
    end if;
  end loop;

  for v_task in
    select *
    from public.tasks
    where user_id = auth.uid()
      and status = 'active'
      and archived_at is null
      and deadline_at is not null
      and deadline_at::date = p_review_date
      and difficulty in ('demanding', 'heroic')
  loop
    if not exists (
      select 1 from public.task_logs where task_id = v_task.id and occurrence_date = p_review_date
    )
    and not exists (
      select 1
      from public.xp_events
      where user_id = auth.uid()
        and source_type = 'task_penalty'
        and source_id = v_task.id
        and metadata->>'date' = p_review_date::text
    ) then
      v_penalty := case when v_task.difficulty = 'heroic' then -10 else -6 end;
      perform public.award_xp(auth.uid(), v_penalty, 'task_penalty', v_task.id, 'Important quest missed', jsonb_build_object('date', p_review_date));
      v_count := v_count + 1;
    end if;
  end loop;

  return jsonb_build_object('penaltiesApplied', v_count, 'date', p_review_date);
end;
$$;

create or replace function public.check_achievements(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_completed_tasks integer;
  v_completed_habits integer;
begin
  select * into v_profile from public.profiles where id = p_user_id;
  if v_profile.id is null then
    return;
  end if;

  select count(*) into v_completed_tasks from public.task_logs where user_id = p_user_id;
  select count(*) into v_completed_habits from public.habit_logs where user_id = p_user_id and completed_at is not null;

  insert into public.user_achievements(user_id, achievement_id)
  select p_user_id, id from public.achievements where code = 'first_quest' and v_completed_tasks >= 1
  on conflict do nothing;

  insert into public.user_achievements(user_id, achievement_id)
  select p_user_id, id from public.achievements where code = 'first_habit' and v_completed_habits >= 1
  on conflict do nothing;

  insert into public.user_achievements(user_id, achievement_id)
  select p_user_id, id from public.achievements where code = 'level_5' and v_profile.level >= 5
  on conflict do nothing;

  insert into public.user_achievements(user_id, achievement_id)
  select p_user_id, id from public.achievements where code = 'streak_7' and v_profile.longest_streak >= 7
  on conflict do nothing;

  insert into public.user_achievements(user_id, achievement_id)
  select p_user_id, id from public.achievements where code = 'xp_5000' and v_profile.total_xp >= 5000
  on conflict do nothing;
end;
$$;

create or replace function public.send_friend_request(p_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target uuid;
  v_friendship public.friendships;
begin
  select id into v_target from public.profiles where lower(username) = lower(p_username) and public_profile = true;
  if v_target is null then
    raise exception 'User not found.';
  end if;
  if v_target = auth.uid() then
    raise exception 'You cannot add yourself.';
  end if;

  insert into public.friendships(requester_id, addressee_id, status)
  values (auth.uid(), v_target, 'pending')
  on conflict (requester_id, addressee_id) do update set updated_at = now()
  returning * into v_friendship;

  return to_jsonb(v_friendship);
end;
$$;

create or replace function public.accept_friend_request(p_friendship_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_friendship public.friendships;
begin
  update public.friendships
  set status = 'accepted'
  where id = p_friendship_id
    and addressee_id = auth.uid()
  returning * into v_friendship;

  if v_friendship.id is null then
    raise exception 'Friend request not found.';
  end if;

  return to_jsonb(v_friendship);
end;
$$;

create or replace function public.create_guild_with_owner(p_name text, p_description text default null, p_public boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guild public.guilds;
begin
  insert into public.guilds(name, description, owner_id, public_guild)
  values (p_name, p_description, auth.uid(), p_public)
  returning * into v_guild;

  insert into public.guild_members(guild_id, user_id, role)
  values (v_guild.id, auth.uid(), 'owner');

  return to_jsonb(v_guild);
end;
$$;

create or replace function public.join_guild_by_code(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guild public.guilds;
begin
  select * into v_guild
  from public.guilds
  where upper(invite_code) = upper(p_invite_code);

  if v_guild.id is null then
    raise exception 'Guild not found.';
  end if;

  insert into public.guild_members(guild_id, user_id, role)
  values (v_guild.id, auth.uid(), 'member')
  on conflict (guild_id, user_id) do nothing;

  return to_jsonb(v_guild);
end;
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tasks enable row level security;
alter table public.task_logs enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.goals enable row level security;
alter table public.xp_events enable row level security;
alter table public.level_history enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.friendships enable row level security;
alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;
alter table public.reminders enable row level security;
alter table public.notification_events enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.dashboard_widgets enable row level security;
alter table public.templates enable row level security;

create policy "Profiles are readable when public or own"
on public.profiles for select
using (public_profile = true or id = auth.uid());

create policy "Users update their profile"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

create policy "Users read own categories"
on public.categories for select using (user_id = auth.uid());
create policy "Users create own categories"
on public.categories for insert with check (user_id = auth.uid());
create policy "Users update own categories"
on public.categories for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users delete own categories"
on public.categories for delete using (user_id = auth.uid());

create policy "Users read own tasks"
on public.tasks for select using (user_id = auth.uid());
create policy "Users create own tasks"
on public.tasks for insert with check (user_id = auth.uid());
create policy "Users update own tasks"
on public.tasks for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users delete own tasks"
on public.tasks for delete using (user_id = auth.uid());

create policy "Users read own task logs"
on public.task_logs for select using (user_id = auth.uid());

create policy "Users read own habits"
on public.habits for select using (user_id = auth.uid());
create policy "Users create own habits"
on public.habits for insert with check (user_id = auth.uid());
create policy "Users update own habits"
on public.habits for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users delete own habits"
on public.habits for delete using (user_id = auth.uid());

create policy "Users read own habit logs"
on public.habit_logs for select using (user_id = auth.uid());

create policy "Users read own goals"
on public.goals for select using (user_id = auth.uid());
create policy "Users create own goals"
on public.goals for insert with check (user_id = auth.uid());
create policy "Users update own goals"
on public.goals for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users delete own goals"
on public.goals for delete using (user_id = auth.uid());

create policy "Users read own XP events"
on public.xp_events for select using (user_id = auth.uid());

create policy "Users read own level history"
on public.level_history for select using (user_id = auth.uid());

create policy "Achievements are readable"
on public.achievements for select using (true);

create policy "Users read own achievements"
on public.user_achievements for select using (user_id = auth.uid());

create policy "Users read their friendships"
on public.friendships for select
using (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "Users create outbound friendship rows"
on public.friendships for insert
with check (requester_id = auth.uid());

create policy "Users update their friendships"
on public.friendships for update
using (requester_id = auth.uid() or addressee_id = auth.uid())
with check (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "Guilds are readable if public or member"
on public.guilds for select
using (
  public_guild = true
  or owner_id = auth.uid()
  or exists (
    select 1 from public.guild_members gm
    where gm.guild_id = id and gm.user_id = auth.uid()
  )
);

create policy "Users can create owned guilds"
on public.guilds for insert with check (owner_id = auth.uid());

create policy "Owners update guilds"
on public.guilds for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "Guild memberships are readable"
on public.guild_members for select
using (true);

create policy "Users join as themselves"
on public.guild_members for insert with check (user_id = auth.uid());

create policy "Users can leave guilds"
on public.guild_members for delete using (user_id = auth.uid());

create policy "Users read own reminders"
on public.reminders for select using (user_id = auth.uid());
create policy "Users create own reminders"
on public.reminders for insert with check (user_id = auth.uid());
create policy "Users update own reminders"
on public.reminders for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Users delete own reminders"
on public.reminders for delete using (user_id = auth.uid());

create policy "Users read own notification events"
on public.notification_events for select using (user_id = auth.uid());

create policy "Users manage own push subscriptions"
on public.push_subscriptions for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Users manage own widgets"
on public.dashboard_widgets for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Users manage own templates"
on public.templates for all
using (user_id = auth.uid())
with check (user_id = auth.uid());
