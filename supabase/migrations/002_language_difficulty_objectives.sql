do $$
begin
  create type public.app_language as enum ('fr', 'en', 'es');
exception when duplicate_object then null;
end $$;

alter table public.profiles
  add column if not exists language public.app_language not null default 'en';

alter table public.habits
  add column if not exists difficulty public.difficulty_level not null default 'standard';

alter table public.goals
  add column if not exists difficulty public.difficulty_level not null default 'standard';

update public.dashboard_widgets
set widget_key = 'daily_objectives'
where widget_key = 'journal_prompt';

update public.profiles
set dashboard_layout = replace(dashboard_layout::text, 'journal_prompt', 'daily_objectives')::jsonb
where dashboard_layout::text like '%journal_prompt%';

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

update public.tasks
set difficulty = difficulty;

update public.habits
set difficulty = difficulty;

update public.goals
set difficulty = difficulty;
