"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { addDays, format, startOfMonth, startOfWeek, subDays } from "date-fns";
import { useAuth } from "@/contexts/AuthProvider";
import { nextReminderIso } from "@/lib/reminders";
import { applyTheme } from "@/lib/theme";
import type {
  Category,
  DashboardWidget,
  Goal,
  Habit,
  JournalEntry,
  LifeData,
  Profile,
  Reminder,
  Template,
  ThemeId,
  UpsertHabitInput,
  UpsertTaskInput
} from "@/lib/types";
import { difficultyRewards } from "@/lib/xp";
import { downloadJson, safeJsonParse, todayKey } from "@/lib/utils";

type Notice = {
  kind: "success" | "error" | "info";
  message: string;
};

type LifeDataContextValue = LifeData & {
  loading: boolean;
  notice: Notice | null;
  refresh: () => Promise<void>;
  clearNotice: () => void;
  createCategory: (name: string, color: string, icon: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  upsertTask: (input: UpsertTaskInput) => Promise<void>;
  completeTask: (id: string, occurrenceDate?: string) => Promise<void>;
  archiveTask: (id: string) => Promise<void>;
  duplicateTask: (taskId: string) => Promise<void>;
  upsertHabit: (input: UpsertHabitInput) => Promise<void>;
  completeHabit: (id: string, date?: string) => Promise<void>;
  archiveHabit: (id: string) => Promise<void>;
  duplicateHabit: (habitId: string) => Promise<void>;
  upsertGoal: (goal: Partial<Goal> & Pick<Goal, "title" | "period">) => Promise<void>;
  updateGoalProgress: (goalId: string, currentValue: number) => Promise<void>;
  completeGoal: (goalId: string) => Promise<void>;
  archiveGoal: (goalId: string) => Promise<void>;
  saveJournal: (entry: Partial<JournalEntry> & { entry_date: string }) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  changeTheme: (theme: ThemeId) => Promise<void>;
  upsertReminder: (reminder: Partial<Reminder> & Pick<Reminder, "title" | "schedule">) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  enableNotifications: () => Promise<void>;
  sendTestNotification: () => Promise<void>;
  saveTemplate: (name: string, kind: Template["kind"], payload: Record<string, unknown>) => Promise<void>;
  applyTemplate: (templateId: string) => Promise<void>;
  deleteTemplate: (templateId: string) => Promise<void>;
  exportData: () => void;
  importData: (file: File) => Promise<void>;
  moveWidget: (widgetId: string, direction: -1 | 1) => Promise<void>;
  toggleWidget: (widgetId: string) => Promise<void>;
  sendFriendRequest: (username: string) => Promise<void>;
  acceptFriendRequest: (friendshipId: string) => Promise<void>;
  createGuild: (name: string, description: string, publicGuild: boolean) => Promise<void>;
  joinGuild: (inviteCode: string) => Promise<void>;
  leaveGuild: (membershipId: string) => Promise<void>;
};

const initialData: LifeData = {
  profile: null,
  categories: [],
  tasks: [],
  taskLogs: [],
  habits: [],
  habitLogs: [],
  goals: [],
  journalEntries: [],
  xpEvents: [],
  levelHistory: [],
  achievements: [],
  friends: [],
  guilds: [],
  reminders: [],
  widgets: [],
  templates: [],
  leaderboard: []
};

const LifeDataContext = createContext<LifeDataContextValue | null>(null);

function cacheKey(userId: string) {
  return `life-os-cache:${userId}`;
}

function localUserAgent() {
  if (typeof navigator === "undefined") return null;
  return navigator.userAgent;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export function LifeDataProvider({ children }: { children: React.ReactNode }) {
  const { supabase, user, session } = useAuth();
  const [data, setData] = useState<LifeData>(initialData);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const clearNotice = useCallback(() => setNotice(null), []);

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setData(initialData);
      return;
    }

    setLoading(true);
    const fallback = safeJsonParse<LifeData>(localStorage.getItem(cacheKey(user.id)), initialData);

    try {
      const since = format(subDays(new Date(), 90), "yyyy-MM-dd");
      const [
        profile,
        categories,
        tasks,
        taskLogs,
        habits,
        habitLogs,
        goals,
        journalEntries,
        xpEvents,
        levelHistory,
        achievements,
        friends,
        guilds,
        reminders,
        widgets,
        templates,
        leaderboard
      ] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase.from("categories").select("*").order("created_at", { ascending: true }),
        supabase.from("tasks").select("*").neq("status", "archived").order("is_pinned", { ascending: false }).order("created_at", { ascending: false }),
        supabase.from("task_logs").select("*").gte("occurrence_date", since).order("occurrence_date", { ascending: false }),
        supabase.from("habits").select("*").is("archived_at", null).order("created_at", { ascending: false }),
        supabase.from("habit_logs").select("*").gte("log_date", since).order("log_date", { ascending: false }),
        supabase.from("goals").select("*").is("archived_at", null).order("starts_on", { ascending: false }),
        supabase.from("journal_entries").select("*").gte("entry_date", since).order("entry_date", { ascending: false }),
        supabase.from("xp_events").select("*").order("created_at", { ascending: false }).limit(120),
        supabase.from("level_history").select("*").order("level", { ascending: true }),
        supabase.from("user_achievements").select("*, achievements(*)").order("unlocked_at", { ascending: false }),
        supabase.from("friendships").select("*, requester:profiles!friendships_requester_id_fkey(*), addressee:profiles!friendships_addressee_id_fkey(*)").order("updated_at", { ascending: false }),
        supabase.from("guild_members").select("*, guilds(*), profiles(*)").order("joined_at", { ascending: false }),
        supabase.from("reminders").select("*").order("created_at", { ascending: false }),
        supabase.from("dashboard_widgets").select("*").order("position", { ascending: true }),
        supabase.from("templates").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("*").eq("public_profile", true).order("total_xp", { ascending: false }).limit(25)
      ]);

      const firstError = [
        profile.error,
        categories.error,
        tasks.error,
        taskLogs.error,
        habits.error,
        habitLogs.error,
        goals.error,
        journalEntries.error,
        xpEvents.error,
        levelHistory.error,
        achievements.error,
        friends.error,
        guilds.error,
        reminders.error,
        widgets.error,
        templates.error,
        leaderboard.error
      ].find(Boolean);

      if (firstError) throw firstError;

      const nextData: LifeData = {
        profile: profile.data as Profile,
        categories: (categories.data || []) as Category[],
        tasks: (tasks.data || []) as LifeData["tasks"],
        taskLogs: (taskLogs.data || []) as LifeData["taskLogs"],
        habits: (habits.data || []) as Habit[],
        habitLogs: (habitLogs.data || []) as LifeData["habitLogs"],
        goals: (goals.data || []) as Goal[],
        journalEntries: (journalEntries.data || []) as JournalEntry[],
        xpEvents: (xpEvents.data || []) as LifeData["xpEvents"],
        levelHistory: (levelHistory.data || []) as LifeData["levelHistory"],
        achievements: (achievements.data || []) as LifeData["achievements"],
        friends: (friends.data || []) as LifeData["friends"],
        guilds: (guilds.data || []) as LifeData["guilds"],
        reminders: (reminders.data || []) as Reminder[],
        widgets: (widgets.data || []) as DashboardWidget[],
        templates: (templates.data || []) as Template[],
        leaderboard: (leaderboard.data || []) as Profile[]
      };

      setData(nextData);
      localStorage.setItem(cacheKey(user.id), JSON.stringify(nextData));

      if (nextData.profile?.theme) {
        applyTheme(nextData.profile.theme);
      }

      const reviewKey = `life-os-review:${user.id}:${format(subDays(new Date(), 1), "yyyy-MM-dd")}`;
      if (!localStorage.getItem(reviewKey)) {
        await supabase.rpc("apply_daily_review");
        localStorage.setItem(reviewKey, "done");
      }
    } catch (error) {
      if (fallback.profile) {
        setData(fallback);
        setNotice({ kind: "info", message: "You are viewing cached data while the sync connection is unavailable." });
      } else {
        setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not load your Life OS data." });
      }
    } finally {
      setLoading(false);
    }
  }, [supabase, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const storedTheme = localStorage.getItem("life-os-theme") as ThemeId | null;
    applyTheme(data.profile?.theme || storedTheme || "premium_minimal");
  }, [data.profile?.theme]);

  const ensureReady = useCallback(() => {
    if (!supabase || !user) throw new Error("You need to be signed in.");
    return { supabase, user };
  }, [supabase, user]);

  const mutate = useCallback(
    async (task: () => Promise<void>, success?: string) => {
      try {
        await task();
        if (success) setNotice({ kind: "success", message: success });
        await refresh();
      } catch (error) {
        setNotice({ kind: "error", message: error instanceof Error ? error.message : "Action failed." });
        throw error;
      }
    },
    [refresh]
  );

  const createCategory = useCallback(
    async (name: string, color: string, icon: string) => {
      await mutate(async () => {
        const ready = ensureReady();
        const { error } = await ready.supabase.from("categories").insert({ user_id: ready.user.id, name, color, icon });
        if (error) throw error;
      }, "Category created.");
    },
    [ensureReady, mutate]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("categories").delete().eq("id", id);
        if (error) throw error;
      }, "Category deleted.");
    },
    [ensureReady, mutate]
  );

  const upsertTask = useCallback(
    async (input: UpsertTaskInput) => {
      await mutate(async () => {
        const ready = ensureReady();
        const payload = {
          user_id: ready.user.id,
          title: input.title,
          description: input.description || null,
          difficulty: input.difficulty,
          category_id: input.category_id || null,
          deadline_at: input.deadline_at || null,
          recurrence_rule: input.recurrence_rule?.frequency === "none" ? null : input.recurrence_rule || null,
          xp_reward: difficultyRewards[input.difficulty].xp,
          is_pinned: Boolean(input.is_pinned)
        };

        const response = input.id
          ? await ready.supabase.from("tasks").update(payload).eq("id", input.id)
          : await ready.supabase.from("tasks").insert(payload);

        if (response.error) throw response.error;
      }, input.id ? "Quest updated." : "Quest created.");
    },
    [ensureReady, mutate]
  );

  const completeTask = useCallback(
    async (id: string, occurrenceDate = todayKey()) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.rpc("complete_task", { p_task_id: id, p_occurrence_date: occurrenceDate });
        if (error) throw error;
      }, "Quest cleared. XP awarded.");
    },
    [ensureReady, mutate]
  );

  const archiveTask = useCallback(
    async (id: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("tasks").update({ status: "archived", archived_at: new Date().toISOString() }).eq("id", id);
        if (error) throw error;
      }, "Quest archived.");
    },
    [ensureReady, mutate]
  );

  const duplicateTask = useCallback(
    async (taskId: string) => {
      const task = data.tasks.find((item) => item.id === taskId);
      if (!task) return;
      await upsertTask({
        title: `${task.title} copy`,
        description: task.description,
        difficulty: task.difficulty,
        category_id: task.category_id,
        deadline_at: task.deadline_at,
        recurrence_rule: task.recurrence_rule,
        is_pinned: task.is_pinned
      });
    },
    [data.tasks, upsertTask]
  );

  const upsertHabit = useCallback(
    async (input: UpsertHabitInput) => {
      await mutate(async () => {
        const ready = ensureReady();
        const payload = {
          user_id: ready.user.id,
          title: input.title,
          description: input.description || null,
          category_id: input.category_id || null,
          schedule: input.schedule,
          reminder_times: input.reminder_times || [],
          target_count: input.target_count || 1,
          base_xp: input.base_xp || 18,
          penalty_xp: input.penalty_xp ?? 6,
          is_important: Boolean(input.is_important),
          streak_rule: input.streak_rule || { graceDays: 0, resetOnMiss: true }
        };

        const response = input.id
          ? await ready.supabase.from("habits").update(payload).eq("id", input.id)
          : await ready.supabase.from("habits").insert(payload);

        if (response.error) throw response.error;
      }, input.id ? "Habit updated." : "Habit created.");
    },
    [ensureReady, mutate]
  );

  const completeHabit = useCallback(
    async (id: string, date = todayKey()) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.rpc("complete_habit", { p_habit_id: id, p_log_date: date });
        if (error) throw error;
      }, "Habit logged. Streak updated.");
    },
    [ensureReady, mutate]
  );

  const archiveHabit = useCallback(
    async (id: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("habits").update({ archived_at: new Date().toISOString() }).eq("id", id);
        if (error) throw error;
      }, "Habit archived.");
    },
    [ensureReady, mutate]
  );

  const duplicateHabit = useCallback(
    async (habitId: string) => {
      const habit = data.habits.find((item) => item.id === habitId);
      if (!habit) return;
      await upsertHabit({
        title: `${habit.title} copy`,
        description: habit.description,
        category_id: habit.category_id,
        schedule: habit.schedule,
        reminder_times: habit.reminder_times,
        target_count: habit.target_count,
        base_xp: habit.base_xp,
        penalty_xp: habit.penalty_xp,
        is_important: habit.is_important,
        streak_rule: habit.streak_rule
      });
    },
    [data.habits, upsertHabit]
  );

  const upsertGoal = useCallback(
    async (goal: Partial<Goal> & Pick<Goal, "title" | "period">) => {
      await mutate(async () => {
        const ready = ensureReady();
        const now = new Date();
        const startsOn = goal.starts_on || format(goal.period === "weekly" ? startOfWeek(now, { weekStartsOn: 1 }) : startOfMonth(now), "yyyy-MM-dd");
        const endsOn = goal.ends_on || format(goal.period === "weekly" ? addDays(startOfWeek(now, { weekStartsOn: 1 }), 6) : addDays(startOfMonth(now), 30), "yyyy-MM-dd");
        const payload = {
          user_id: ready.user.id,
          title: goal.title,
          description: goal.description || null,
          period: goal.period,
          starts_on: startsOn,
          ends_on: endsOn,
          target_value: goal.target_value || 1,
          current_value: goal.current_value || 0,
          xp_reward: goal.xp_reward || (goal.period === "weekly" ? 120 : 350),
          is_pinned: Boolean(goal.is_pinned)
        };

        const response = goal.id
          ? await ready.supabase.from("goals").update(payload).eq("id", goal.id)
          : await ready.supabase.from("goals").insert(payload);
        if (response.error) throw response.error;
      }, goal.id ? "Goal updated." : "Goal created.");
    },
    [ensureReady, mutate]
  );

  const updateGoalProgress = useCallback(
    async (goalId: string, currentValue: number) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("goals").update({ current_value: currentValue }).eq("id", goalId);
        if (error) throw error;
      }, "Goal progress updated.");
    },
    [ensureReady, mutate]
  );

  const completeGoal = useCallback(
    async (goalId: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.rpc("complete_goal", { p_goal_id: goalId });
        if (error) throw error;
      }, "Goal completed. XP awarded.");
    },
    [ensureReady, mutate]
  );

  const archiveGoal = useCallback(
    async (goalId: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("goals").update({ archived_at: new Date().toISOString() }).eq("id", goalId);
        if (error) throw error;
      }, "Goal archived.");
    },
    [ensureReady, mutate]
  );

  const saveJournal = useCallback(
    async (entry: Partial<JournalEntry> & { entry_date: string }) => {
      await mutate(async () => {
        const ready = ensureReady();
        const { error } = await ready.supabase.from("journal_entries").upsert({
          user_id: ready.user.id,
          entry_date: entry.entry_date,
          morning_plan: entry.morning_plan || null,
          reflection: entry.reflection || null,
          notes: entry.notes || null,
          mood: entry.mood || null,
          focus_score: entry.focus_score || null
        }, { onConflict: "user_id,entry_date" });
        if (error) throw error;
      }, "Journal saved.");
    },
    [ensureReady, mutate]
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      await mutate(async () => {
        const { supabase, user } = ensureReady();
        const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
        if (error) throw error;
      }, "Profile updated.");
    },
    [ensureReady, mutate]
  );

  const changeTheme = useCallback(
    async (theme: ThemeId) => {
      applyTheme(theme);
      await updateProfile({ theme });
    },
    [updateProfile]
  );

  const upsertReminder = useCallback(
    async (reminder: Partial<Reminder> & Pick<Reminder, "title" | "schedule">) => {
      await mutate(async () => {
        const ready = ensureReady();
        const payload = {
          user_id: ready.user.id,
          target_type: reminder.target_type || "general",
          target_id: reminder.target_id || null,
          title: reminder.title,
          body: reminder.body || null,
          schedule: reminder.schedule,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          next_fire_at: nextReminderIso(reminder.schedule),
          sound: reminder.sound ?? true,
          vibration: reminder.vibration ?? true,
          enabled: reminder.enabled ?? true
        };

        const response = reminder.id
          ? await ready.supabase.from("reminders").update(payload).eq("id", reminder.id)
          : await ready.supabase.from("reminders").insert(payload);
        if (response.error) throw response.error;
      }, reminder.id ? "Reminder updated." : "Reminder created.");
    },
    [ensureReady, mutate]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("reminders").delete().eq("id", id);
        if (error) throw error;
      }, "Reminder deleted.");
    },
    [ensureReady, mutate]
  );

  const enableNotifications = useCallback(async () => {
    const ready = ensureReady();
    if (!("serviceWorker" in navigator) || !("Notification" in window)) {
      setNotice({ kind: "error", message: "This browser does not support installable notifications." });
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setNotice({ kind: "info", message: "Notifications were not enabled." });
      return;
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

    if (vapidKey && "PushManager" in window) {
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey)
      });
      const json = subscription.toJSON();
      const { error } = await ready.supabase.from("push_subscriptions").upsert(
        {
          user_id: ready.user.id,
          endpoint: json.endpoint,
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
          user_agent: localUserAgent(),
          last_seen_at: new Date().toISOString()
        },
        { onConflict: "endpoint" }
      );
      if (error) throw error;
    }

    for (const reminder of data.reminders.filter((item) => item.enabled && item.next_fire_at)) {
      registration.active?.postMessage({
        type: "SCHEDULE_LOCAL_REMINDER",
        reminder: {
          title: reminder.title,
          body: reminder.body,
          fireAt: reminder.next_fire_at,
          sound: reminder.sound,
          vibration: reminder.vibration
        }
      });
    }

    setNotice({ kind: "success", message: "Notifications enabled for this device." });
  }, [data.reminders, ensureReady]);

  const sendTestNotification = useCallback(async () => {
    if (!session?.access_token) throw new Error("You need to be signed in.");
    const response = await fetch("/api/notifications/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`
      },
      body: JSON.stringify({ title: "Life OS", body: "Your reminder channel is active." })
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || "Could not send test notification.");
    }
    setNotice({ kind: "success", message: "Test notification sent." });
  }, [session?.access_token]);

  const saveTemplate = useCallback(
    async (name: string, kind: Template["kind"], payload: Record<string, unknown>) => {
      await mutate(async () => {
        const ready = ensureReady();
        const { error } = await ready.supabase.from("templates").insert({ user_id: ready.user.id, name, kind, payload });
        if (error) throw error;
      }, "Template saved.");
    },
    [ensureReady, mutate]
  );

  const applyTemplate = useCallback(
    async (templateId: string) => {
      const template = data.templates.find((item) => item.id === templateId);
      if (!template) return;
      if (template.kind === "task") {
        await upsertTask(template.payload as UpsertTaskInput);
      } else if (template.kind === "habit") {
        await upsertHabit(template.payload as UpsertHabitInput);
      } else {
        const routine = template.payload as { tasks?: UpsertTaskInput[]; habits?: UpsertHabitInput[] };
        for (const task of routine.tasks || []) await upsertTask(task);
        for (const habit of routine.habits || []) await upsertHabit(habit);
      }
    },
    [data.templates, upsertHabit, upsertTask]
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("templates").delete().eq("id", templateId);
        if (error) throw error;
      }, "Template deleted.");
    },
    [ensureReady, mutate]
  );

  const exportData = useCallback(() => {
    downloadJson(`life-os-export-${todayKey()}.json`, {
      exportedAt: new Date().toISOString(),
      profile: data.profile,
      categories: data.categories,
      tasks: data.tasks,
      habits: data.habits,
      goals: data.goals,
      journalEntries: data.journalEntries,
      reminders: data.reminders,
      templates: data.templates,
      widgets: data.widgets
    });
  }, [data]);

  const importData = useCallback(
    async (file: File) => {
      const text = await file.text();
      const imported = JSON.parse(text) as Partial<LifeData>;
      await mutate(async () => {
        const ready = ensureReady();
        const addUser = <T extends Record<string, unknown>>(rows: T[] = []) =>
          rows.map(({ id: _id, created_at: _created, updated_at: _updated, user_id: _oldUser, ...row }) => ({
            ...row,
            user_id: ready.user.id
          }));

        const batches = [
          ["categories", addUser(imported.categories as unknown as Record<string, unknown>[])],
          ["tasks", addUser(imported.tasks as unknown as Record<string, unknown>[])],
          ["habits", addUser(imported.habits as unknown as Record<string, unknown>[])],
          ["goals", addUser(imported.goals as unknown as Record<string, unknown>[])],
          ["journal_entries", addUser(imported.journalEntries as unknown as Record<string, unknown>[])],
          ["reminders", addUser(imported.reminders as unknown as Record<string, unknown>[])],
          ["templates", addUser(imported.templates as unknown as Record<string, unknown>[])]
        ] as const;

        for (const [table, rows] of batches) {
          if (!rows.length) continue;
          const { error } = await ready.supabase.from(table).insert(rows);
          if (error) throw error;
        }
      }, "Import completed.");
    },
    [ensureReady, mutate]
  );

  const moveWidget = useCallback(
    async (widgetId: string, direction: -1 | 1) => {
      const sorted = [...data.widgets].sort((a, b) => a.position - b.position);
      const index = sorted.findIndex((widget) => widget.id === widgetId);
      const swapIndex = index + direction;
      if (index < 0 || swapIndex < 0 || swapIndex >= sorted.length) return;
      const current = sorted[index];
      const target = sorted[swapIndex];

      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error: first } = await supabase.from("dashboard_widgets").update({ position: target.position }).eq("id", current.id);
        if (first) throw first;
        const { error: second } = await supabase.from("dashboard_widgets").update({ position: current.position }).eq("id", target.id);
        if (second) throw second;
      }, "Dashboard layout updated.");
    },
    [data.widgets, ensureReady, mutate]
  );

  const toggleWidget = useCallback(
    async (widgetId: string) => {
      const widget = data.widgets.find((item) => item.id === widgetId);
      if (!widget) return;
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("dashboard_widgets").update({ visible: !widget.visible }).eq("id", widgetId);
        if (error) throw error;
      }, "Widget visibility updated.");
    },
    [data.widgets, ensureReady, mutate]
  );

  const sendFriendRequest = useCallback(
    async (username: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.rpc("send_friend_request", { p_username: username });
        if (error) throw error;
      }, "Friend request sent.");
    },
    [ensureReady, mutate]
  );

  const acceptFriendRequest = useCallback(
    async (friendshipId: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.rpc("accept_friend_request", { p_friendship_id: friendshipId });
        if (error) throw error;
      }, "Friend request accepted.");
    },
    [ensureReady, mutate]
  );

  const createGuild = useCallback(
    async (name: string, description: string, publicGuild: boolean) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.rpc("create_guild_with_owner", { p_name: name, p_description: description, p_public: publicGuild });
        if (error) throw error;
      }, "Guild created.");
    },
    [ensureReady, mutate]
  );

  const joinGuild = useCallback(
    async (inviteCode: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.rpc("join_guild_by_code", { p_invite_code: inviteCode });
        if (error) throw error;
      }, "Guild joined.");
    },
    [ensureReady, mutate]
  );

  const leaveGuild = useCallback(
    async (membershipId: string) => {
      await mutate(async () => {
        const { supabase } = ensureReady();
        const { error } = await supabase.from("guild_members").delete().eq("id", membershipId);
        if (error) throw error;
      }, "Guild left.");
    },
    [ensureReady, mutate]
  );

  const value = useMemo<LifeDataContextValue>(
    () => ({
      ...data,
      loading,
      notice,
      refresh,
      clearNotice,
      createCategory,
      deleteCategory,
      upsertTask,
      completeTask,
      archiveTask,
      duplicateTask,
      upsertHabit,
      completeHabit,
      archiveHabit,
      duplicateHabit,
      upsertGoal,
      updateGoalProgress,
      completeGoal,
      archiveGoal,
      saveJournal,
      updateProfile,
      changeTheme,
      upsertReminder,
      deleteReminder,
      enableNotifications,
      sendTestNotification,
      saveTemplate,
      applyTemplate,
      deleteTemplate,
      exportData,
      importData,
      moveWidget,
      toggleWidget,
      sendFriendRequest,
      acceptFriendRequest,
      createGuild,
      joinGuild,
      leaveGuild
    }),
    [
      acceptFriendRequest,
      applyTemplate,
      archiveGoal,
      archiveHabit,
      archiveTask,
      changeTheme,
      clearNotice,
      completeGoal,
      completeHabit,
      completeTask,
      createCategory,
      createGuild,
      data,
      deleteCategory,
      deleteReminder,
      deleteTemplate,
      duplicateHabit,
      duplicateTask,
      enableNotifications,
      exportData,
      importData,
      joinGuild,
      leaveGuild,
      loading,
      moveWidget,
      notice,
      refresh,
      saveJournal,
      saveTemplate,
      sendFriendRequest,
      sendTestNotification,
      toggleWidget,
      updateGoalProgress,
      updateProfile,
      upsertGoal,
      upsertHabit,
      upsertReminder,
      upsertTask
    ]
  );

  return <LifeDataContext.Provider value={value}>{children}</LifeDataContext.Provider>;
}

export function useLifeData() {
  const context = useContext(LifeDataContext);
  if (!context) {
    throw new Error("useLifeData must be used inside LifeDataProvider.");
  }
  return context;
}
