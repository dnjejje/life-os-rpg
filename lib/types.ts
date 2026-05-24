export type ThemeId =
  | "premium_minimal"
  | "luxury_dark"
  | "solo_leveling"
  | "discipline"
  | "dopamine_clean";

export type Difficulty = "trivial" | "standard" | "demanding" | "heroic";
export type TaskStatus = "active" | "completed" | "archived";
export type GoalPeriod = "weekly" | "monthly";
export type FriendshipStatus = "pending" | "accepted" | "blocked";
export type WidgetKey =
  | "daily_command"
  | "xp_progress"
  | "habit_matrix"
  | "discipline_score"
  | "weekly_chart"
  | "journal_prompt"
  | "social_rank";

export type RecurrenceRule = {
  frequency: "none" | "daily" | "weekly" | "monthly" | "custom";
  days?: number[];
  interval?: number;
  until?: string | null;
};

export type ReminderSchedule = {
  type: "once" | "daily" | "weekly" | "monthly" | "interval";
  at?: string;
  days?: number[];
  intervalMinutes?: number;
  date?: string;
};

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  theme: ThemeId;
  level: number;
  total_xp: number;
  discipline_score: number;
  current_streak: number;
  longest_streak: number;
  public_profile: boolean;
  profile_accent: string | null;
  dashboard_layout: WidgetKey[];
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  created_at: string;
};

export type QuestTask = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  difficulty: Difficulty;
  category_id: string | null;
  deadline_at: string | null;
  recurrence_rule: RecurrenceRule | null;
  status: TaskStatus;
  xp_reward: number;
  is_pinned: boolean;
  archived_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TaskLog = {
  id: string;
  task_id: string;
  user_id: string;
  occurrence_date: string;
  completed_at: string;
  xp_awarded: number;
};

export type Habit = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  schedule: RecurrenceRule;
  reminder_times: string[];
  target_count: number;
  base_xp: number;
  penalty_xp: number;
  streak_rule: {
    graceDays: number;
    resetOnMiss: boolean;
  };
  is_important: boolean;
  current_streak: number;
  longest_streak: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

export type HabitLog = {
  id: string;
  habit_id: string;
  user_id: string;
  log_date: string;
  completed_count: number;
  completed_at: string | null;
  xp_awarded: number;
};

export type Goal = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  period: GoalPeriod;
  starts_on: string;
  ends_on: string;
  target_value: number;
  current_value: number;
  xp_reward: number;
  is_pinned: boolean;
  completed_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

export type JournalEntry = {
  id: string;
  user_id: string;
  entry_date: string;
  morning_plan: string | null;
  reflection: string | null;
  notes: string | null;
  mood: number | null;
  focus_score: number | null;
  created_at: string;
  updated_at: string;
};

export type XpEvent = {
  id: string;
  user_id: string;
  amount: number;
  source_type: string;
  source_id: string | null;
  reason: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type LevelHistory = {
  id: string;
  user_id: string;
  level: number;
  total_xp: number;
  reached_at: string;
};

export type Achievement = {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  xp_reward: number;
};

export type UserAchievement = {
  id: string;
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
  achievements?: Achievement;
};

export type Friendship = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
  updated_at: string;
  requester?: Profile;
  addressee?: Profile;
};

export type Guild = {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  invite_code: string;
  public_guild: boolean;
  created_at: string;
};

export type GuildMember = {
  id: string;
  guild_id: string;
  user_id: string;
  role: "owner" | "officer" | "member";
  joined_at: string;
  profiles?: Profile;
  guilds?: Guild;
};

export type Reminder = {
  id: string;
  user_id: string;
  target_type: "task" | "habit" | "goal" | "general";
  target_id: string | null;
  title: string;
  body: string | null;
  schedule: ReminderSchedule;
  timezone: string;
  next_fire_at: string | null;
  sound: boolean;
  vibration: boolean;
  enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type DashboardWidget = {
  id: string;
  user_id: string;
  widget_key: WidgetKey;
  position: number;
  visible: boolean;
  size: "compact" | "wide" | "full";
  config: Record<string, unknown>;
};

export type Template = {
  id: string;
  user_id: string;
  name: string;
  kind: "task" | "habit" | "routine";
  payload: Record<string, unknown>;
  created_at: string;
};

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string;
};

export type LifeData = {
  profile: Profile | null;
  categories: Category[];
  tasks: QuestTask[];
  taskLogs: TaskLog[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  journalEntries: JournalEntry[];
  xpEvents: XpEvent[];
  levelHistory: LevelHistory[];
  achievements: UserAchievement[];
  friends: Friendship[];
  guilds: GuildMember[];
  reminders: Reminder[];
  widgets: DashboardWidget[];
  templates: Template[];
  leaderboard: Profile[];
};

export type UpsertTaskInput = {
  id?: string;
  title: string;
  description?: string | null;
  difficulty: Difficulty;
  category_id?: string | null;
  deadline_at?: string | null;
  recurrence_rule?: RecurrenceRule | null;
  is_pinned?: boolean;
};

export type UpsertHabitInput = {
  id?: string;
  title: string;
  description?: string | null;
  category_id?: string | null;
  schedule: RecurrenceRule;
  reminder_times?: string[];
  target_count?: number;
  base_xp?: number;
  penalty_xp?: number;
  is_important?: boolean;
  streak_rule?: {
    graceDays: number;
    resetOnMiss: boolean;
  };
};
