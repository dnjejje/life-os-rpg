"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  Download,
  Flame,
  Gauge,
  Gem,
  LayoutDashboard,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Save,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Upload,
  Users,
  Zap
} from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { eachDayOfInterval, format, subDays } from "date-fns";
import { AuthProvider, useAuth } from "@/contexts/AuthProvider";
import { LifeDataProvider, useLifeData } from "@/contexts/LifeDataProvider";
import { languages, normalizeLanguage, uiCopy } from "@/lib/i18n";
import { humanReminderSchedule } from "@/lib/reminders";
import { themes } from "@/lib/theme";
import type {
  AppLanguage,
  Difficulty,
  GoalPeriod,
  Habit,
  QuestTask,
  RecurrenceRule,
  ReminderSchedule,
  UpsertHabitInput,
} from "@/lib/types";
import { cn, prettyDate, prettyDateTime, todayKey } from "@/lib/utils";
import {
  difficultyRewards,
  disciplineLabel,
  getDifficultyReward,
  getLevelProgress,
  goalXpForDifficulty,
  habitBonusForStreak,
  habitXpForDifficulty
} from "@/lib/xp";

type ViewId = "command" | "quests" | "habits" | "stats" | "social" | "settings";

const navItems: Array<{ id: ViewId; icon: typeof LayoutDashboard }> = [
  { id: "command", icon: LayoutDashboard },
  { id: "quests", icon: Swords },
  { id: "habits", icon: Flame },
  { id: "stats", icon: Gauge },
  { id: "social", icon: Users },
  { id: "settings", icon: Settings }
];

const recurrenceOptions: RecurrenceRule[] = [
  { frequency: "none" },
  { frequency: "daily" },
  { frequency: "weekly", days: [1, 3, 5] },
  { frequency: "custom", days: [1, 2, 3, 4, 5] }
];

function useAppLanguage(): AppLanguage {
  const data = useLifeData();
  return normalizeLanguage(data.profile?.language);
}

function useCopy() {
  return uiCopy[useAppLanguage()];
}

function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "icon";
}) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[14px] border font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-sm",
        size === "icon" && "h-10 w-10 p-0",
        variant === "primary" &&
          "border-transparent bg-[var(--accent)] text-white shadow-glow hover:brightness-110",
        variant === "secondary" &&
          "border-[var(--line)] bg-[var(--surface-muted)] text-[var(--text)] hover:bg-[var(--surface-strong)]",
        variant === "ghost" && "border-transparent bg-transparent text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
        variant === "danger" &&
          "border-transparent bg-[color-mix(in_srgb,var(--danger)_92%,black)] text-white hover:brightness-110",
        className
      )}
    />
  );
}

function Field({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium text-[var(--muted)]">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-[var(--text)] outline-none transition placeholder:text-[var(--subtle)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]",
        props.className
      )}
    />
  );
}

function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cn(
        "min-h-28 w-full resize-y rounded-[14px] border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[var(--text)] outline-none transition placeholder:text-[var(--subtle)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]",
        props.className
      )}
    />
  );
}

function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "h-11 w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-muted)] px-3 text-[var(--text)] outline-none transition focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]",
        props.className
      )}
    />
  );
}

function Panel({
  title,
  eyebrow,
  action,
  children,
  className
}: {
  title?: string;
  eyebrow?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("glass rounded-[var(--radius)] p-4 md:p-5", className)}>
      {(title || action || eyebrow) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--subtle)]">{eyebrow}</p>}
            {title && <h2 className="text-lg font-semibold text-[var(--text)]">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Modal({
  open,
  title,
  onClose,
  children
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-end bg-black/42 p-0 backdrop-blur-sm md:place-items-center md:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="max-h-[92vh] w-full overflow-y-auto rounded-t-[24px] border border-[var(--line)] bg-[var(--surface-strong)] p-5 shadow-soft-xl md:max-w-2xl md:rounded-[24px]"
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 32, opacity: 0, scale: 0.98 }}
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold">{title}</h3>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
                <ChevronRight className="h-5 w-5 rotate-90" />
              </Button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function EmptyState({
  icon: Icon,
  title,
  action
}: {
  icon: typeof Sparkles;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid place-items-center rounded-[18px] border border-dashed border-[var(--line)] bg-[var(--surface-muted)] px-5 py-10 text-center">
      <Icon className="mb-3 h-8 w-8 text-[var(--accent)]" />
      <p className="max-w-sm text-sm font-medium text-[var(--muted)]">{title}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function isScheduledToday(rule: RecurrenceRule | null) {
  if (!rule || rule.frequency === "none" || rule.frequency === "daily") return true;
  const today = new Date();
  if (rule.frequency === "monthly") return rule.days?.includes(today.getDate()) ?? today.getDate() === 1;
  return rule.days?.includes(today.getDay()) ?? true;
}

function taskDoneToday(task: QuestTask, logs: ReturnType<typeof useLifeData>["taskLogs"]) {
  const today = todayKey();
  if (task.completed_at && (!task.recurrence_rule || task.recurrence_rule.frequency === "none")) return true;
  return logs.some((log) => log.task_id === task.id && log.occurrence_date === today);
}

function habitDoneToday(habit: Habit, logs: ReturnType<typeof useLifeData>["habitLogs"]) {
  const today = todayKey();
  return logs.some((log) => log.habit_id === habit.id && log.log_date === today && log.completed_at);
}

function AppRoot() {
  return (
    <AuthProvider>
      <LifeDataProvider>
        <AuthGate />
      </LifeDataProvider>
    </AuthProvider>
  );
}

function AuthGate() {
  const auth = useAuth();

  if (!auth.configured) return <SetupScreen />;
  if (auth.loading) return <Splash />;
  if (!auth.user) return <AuthScreen />;
  return <AppShell />;
}

function Splash() {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="glass grid place-items-center gap-4 rounded-[28px] p-8">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
        <p className="text-sm font-medium text-[var(--muted)]">Loading Life OS</p>
      </div>
    </main>
  );
}

function SetupScreen() {
  return (
    <main className="mx-auto grid min-h-screen max-w-3xl place-items-center px-5 py-10">
      <Panel className="w-full" eyebrow="Setup" title="Connect your free Supabase project">
        <div className="space-y-4 text-sm leading-6 text-[var(--muted)]">
          <p>
            Create a `.env.local` file from `.env.example`, paste your Supabase URL and anon key, then run the SQL
            migration in `supabase/migrations/001_life_os_schema.sql`.
          </p>
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface-muted)] p-4 font-mono text-xs text-[var(--text)]">
            cp .env.example .env.local
            <br />
            npm install
            <br />
            npm run dev
          </div>
          <p>
            No paid services are required. The app uses Supabase free tier for auth and sync, and standard browser PWA
            APIs for installation and notifications.
          </p>
        </div>
      </Panel>
    </main>
  );
}

function AuthScreen() {
  const { signIn, signUp, signInWithMagicLink } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      if (mode === "signin") {
        await signIn(email, password);
      } else {
        await signUp(email, password, username);
        setMessage("Account created. Check your email if confirmation is enabled.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function magicLink() {
    setLoading(true);
    setMessage("");
    try {
      await signInWithMagicLink(email);
      setMessage("Magic link sent.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send magic link.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-5 md:p-8">
      <div className="mx-auto grid min-h-[calc(100vh-2.5rem)] max-w-6xl items-center gap-6 md:grid-cols-[1.1fr_0.9fr]">
        <section className="relative overflow-hidden rounded-[30px] border border-[var(--line)] bg-[#090611] p-6 text-white shadow-soft-xl md:p-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_10%,rgba(54,215,255,0.28),transparent_34%),radial-gradient(circle_at_75%_35%,rgba(159,107,255,0.34),transparent_30%),linear-gradient(135deg,rgba(255,255,255,0.08),transparent)]" />
          <div className="relative z-10 max-w-2xl">
            <div className="mb-12 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
              <Sparkles className="h-4 w-4" />
              Life OS RPG
            </div>
            <h1 className="max-w-xl text-4xl font-semibold leading-tight md:text-6xl">
              Real life progression, disciplined and beautifully tuned.
            </h1>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                ["XP", "Fair rewards"],
                ["Streaks", "Light pressure"],
                ["Guilds", "Clean social"]
              ].map(([label, value]) => (
                <div key={label} className="rounded-[18px] border border-white/12 bg-white/10 p-4 backdrop-blur">
                  <p className="text-2xl font-semibold">{label}</p>
                  <p className="mt-1 text-sm text-white/64">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <Panel title={mode === "signin" ? "Enter Command" : "Create Profile"} className="w-full">
          <form className="space-y-4" onSubmit={submit}>
            <div className="grid grid-cols-2 gap-2 rounded-[16px] border border-[var(--line)] bg-[var(--surface-muted)] p-1">
              <Button type="button" variant={mode === "signin" ? "primary" : "ghost"} onClick={() => setMode("signin")}>
                Sign in
              </Button>
              <Button type="button" variant={mode === "signup" ? "primary" : "ghost"} onClick={() => setMode("signup")}>
                Sign up
              </Button>
            </div>
            {mode === "signup" && (
              <Field label="Username">
                <Input value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} maxLength={24} required />
              </Field>
            )}
            <Field label="Email">
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </Field>
            <Field label="Password">
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required />
            </Field>
            <Button className="w-full" type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "signin" ? "Sign in" : "Create account"}
            </Button>
            <Button className="w-full" type="button" variant="secondary" onClick={magicLink} disabled={!email || loading}>
              <Zap className="h-4 w-4" />
              Send magic link
            </Button>
            {message && <p className="rounded-[14px] bg-[var(--surface-muted)] p-3 text-sm text-[var(--muted)]">{message}</p>}
          </form>
        </Panel>
      </div>
    </main>
  );
}

function AppShell() {
  const { signOut } = useAuth();
  const data = useLifeData();
  const copy = useCopy();
  const [activeView, setActiveView] = useState<ViewId>(() => {
    if (typeof window === "undefined") return "command";
    const param = new URLSearchParams(window.location.search).get("view") as ViewId | null;
    return navItems.some((item) => item.id === param) ? param! : "command";
  });

  const progress = getLevelProgress(data.profile?.total_xp || 0);

  function navigate(view: ViewId) {
    setActiveView(view);
    const url = new URL(window.location.href);
    url.searchParams.set("view", view);
    window.history.replaceState({}, "", url);
  }

  return (
    <main className="min-h-screen pb-[calc(var(--nav-height)+1rem)] md:pb-0">
      <div className="mx-auto grid w-full max-w-[1440px] gap-4 px-3 py-3 md:grid-cols-[96px_1fr] md:p-5 lg:grid-cols-[250px_1fr]">
        <aside className="glass sticky top-5 hidden h-[calc(100vh-2.5rem)] rounded-[26px] p-3 md:flex md:flex-col">
          <div className="mb-4 flex items-center gap-3 rounded-[18px] bg-[var(--surface-muted)] p-3">
            <div className="grid h-11 w-11 place-items-center rounded-[14px] bg-[var(--accent)] text-white shadow-glow">
              <Gem className="h-5 w-5" />
            </div>
            <div className="hidden min-w-0 lg:block">
              <p className="truncate text-sm font-semibold">{data.profile?.display_name || data.profile?.username}</p>
              <p className="text-xs text-[var(--muted)]">{copy.common.level} {progress.level}</p>
            </div>
          </div>
          <nav className="grid gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={cn(
                  "flex h-12 items-center justify-center gap-3 rounded-[16px] px-3 text-sm font-medium text-[var(--muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)] lg:justify-start",
                  activeView === item.id && "bg-[var(--accent)] text-white shadow-glow hover:bg-[var(--accent)] hover:text-white"
                )}
              >
                <item.icon className="h-5 w-5" />
                <span className="hidden lg:inline">{copy.nav[item.id]}</span>
              </button>
            ))}
          </nav>
          <div className="mt-auto">
            <Button variant="ghost" className="w-full justify-center lg:justify-start" onClick={signOut}>
              <LogOut className="h-4 w-4" />
              <span className="hidden lg:inline">{copy.common.signOut}</span>
            </Button>
          </div>
        </aside>

        <section className="min-w-0">
          <TopBar activeView={activeView} />
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {activeView === "command" && <CommandView setActiveView={navigate} />}
              {activeView === "quests" && <QuestsView />}
              {activeView === "habits" && <HabitsView />}
              {activeView === "stats" && <StatsView />}
              {activeView === "social" && <SocialView />}
              {activeView === "settings" && <SettingsView />}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>

      <nav className="glass fixed inset-x-3 bottom-3 z-40 grid h-[var(--nav-height)] grid-cols-6 rounded-[24px] p-2 md:hidden">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => navigate(item.id)}
            className={cn(
              "grid place-items-center rounded-[16px] text-[var(--muted)] transition",
              activeView === item.id && "bg-[var(--accent)] text-white shadow-glow"
            )}
            aria-label={copy.nav[item.id]}
          >
            <item.icon className="h-5 w-5" />
            <span className="mt-1 text-[10px] font-semibold">{copy.nav[item.id].slice(0, 5)}</span>
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {data.notice && (
          <motion.div
            className={cn(
              "fixed left-1/2 top-4 z-[60] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 rounded-[18px] border p-4 shadow-soft-xl",
              data.notice.kind === "error"
                ? "border-[color-mix(in_srgb,var(--danger)_40%,transparent)] bg-[color-mix(in_srgb,var(--danger)_16%,var(--surface-strong))]"
                : "border-[var(--line)] bg-[var(--surface-strong)]"
            )}
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            onClick={data.clearNotice}
          >
            <p className="text-sm font-medium">{data.notice.message}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function TopBar({ activeView }: { activeView: ViewId }) {
  const data = useLifeData();
  const copy = useCopy();
  const progress = getLevelProgress(data.profile?.total_xp || 0);
  const title = copy.nav[activeView] || copy.nav.command;

  return (
    <header className="mb-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--subtle)]">{format(new Date(), "EEEE, MMM d")}</p>
        <h1 className="mt-1 text-2xl font-semibold md:text-4xl">{title}</h1>
      </div>
      <div className="glass grid gap-3 rounded-[22px] p-3 md:w-[420px]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-[16px] bg-[var(--accent)] text-white shadow-glow">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">{copy.common.level} {progress.level}</p>
              <p className="text-xs text-[var(--muted)]">{progress.remaining} XP</p>
            </div>
          </div>
          <div className="rounded-[14px] bg-[var(--surface-muted)] px-3 py-2 text-right">
            <p className="text-sm font-semibold">{data.profile?.discipline_score?.toFixed(0) || 50}</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--subtle)]">{disciplineLabel(data.profile?.discipline_score || 50)}</p>
          </div>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-[var(--surface-muted)]">
          <motion.div
            className="xp-shine h-full rounded-full bg-gradient-to-r from-[var(--accent)] via-[var(--accent-2)] to-[var(--accent-3)]"
            initial={{ width: 0 }}
            animate={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>
    </header>
  );
}

function CommandView({ setActiveView }: { setActiveView: (view: ViewId) => void }) {
  const data = useLifeData();
  const copy = useCopy();
  const [taskEditor, setTaskEditor] = useState<QuestTask | null | "new">(null);
  const today = todayKey();
  const tasksToday = data.tasks.filter((task) => task.status === "active" && isScheduledToday(task.recurrence_rule));
  const habitsToday = data.habits.filter((habit) => isScheduledToday(habit.schedule));
  const completedTasks = tasksToday.filter((task) => taskDoneToday(task, data.taskLogs));
  const completedHabits = habitsToday.filter((habit) => habitDoneToday(habit, data.habitLogs));
  const dailyXp = data.xpEvents.filter((event) => event.created_at.startsWith(today)).reduce((sum, event) => sum + event.amount, 0);
  const pinnedGoals = data.goals.filter((goal) => goal.is_pinned && !goal.completed_at).slice(0, 3);

  return (
    <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
      <section className="grid gap-4">
        <Panel
          eyebrow={copy.common.dailyCommand}
          title={copy.common.progressionLoop}
          action={
            <Button size="sm" onClick={() => setTaskEditor("new")}>
              <Plus className="h-4 w-4" />
              {copy.common.createObjective}
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric icon={Swords} label={copy.common.todayObjectives} value={`${completedTasks.length}/${tasksToday.length}`} />
            <Metric icon={Flame} label={copy.common.habits} value={`${completedHabits.length}/${habitsToday.length}`} />
            <Metric icon={Zap} label={copy.common.xpToday} value={dailyXp.toString()} />
          </div>
          <div className="mt-5 grid gap-3">
            {tasksToday.length === 0 && habitsToday.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title={copy.common.noSystem}
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button size="sm" onClick={() => setTaskEditor("new")}>{copy.common.createObjective}</Button>
                    <Button size="sm" variant="secondary" onClick={() => setActiveView("habits")}>{copy.common.habits}</Button>
                  </div>
                }
              />
            ) : (
              <>
                {tasksToday.slice(0, 4).map((task) => (
                  <CompactTask key={task.id} task={task} />
                ))}
                {habitsToday.slice(0, 4).map((habit) => (
                  <CompactHabit key={habit.id} habit={habit} />
                ))}
              </>
            )}
          </div>
        </Panel>

        <Panel title={copy.common.pinnedGoals} action={<Button size="sm" variant="secondary" onClick={() => setActiveView("quests")}>{copy.common.manage}</Button>}>
          <div className="grid gap-3 md:grid-cols-3">
            {pinnedGoals.length ? (
              pinnedGoals.map((goal) => <GoalCard key={goal.id} goal={goal} compact />)
            ) : (
              <div className="md:col-span-3">
                <EmptyState icon={Shield} title={copy.common.noPinnedGoals} />
              </div>
            )}
          </div>
        </Panel>
      </section>

      <section className="grid gap-4">
        <LevelCard />
        <Panel title={copy.common.recentXp}>
          <div className="grid gap-2">
            {data.xpEvents.slice(0, 6).map((event) => (
              <div key={event.id} className="flex items-center justify-between rounded-[16px] bg-[var(--surface-muted)] p-3">
                <div>
                  <p className="text-sm font-medium">{event.reason}</p>
                  <p className="text-xs text-[var(--muted)]">{prettyDateTime(event.created_at)}</p>
                </div>
                <p className={cn("font-semibold", event.amount >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]")}>
                  {event.amount >= 0 ? "+" : ""}
                  {event.amount}
                </p>
              </div>
            ))}
            {!data.xpEvents.length && <EmptyState icon={Zap} title={copy.common.noXp} />}
          </div>
        </Panel>
      </section>
      <TaskModal open={taskEditor !== null} task={taskEditor === "new" ? null : taskEditor} onClose={() => setTaskEditor(null)} />
    </div>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof Swords; label: string; value: string }) {
  return (
    <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface-muted)] p-4">
      <Icon className="mb-4 h-5 w-5 text-[var(--accent)]" />
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-sm text-[var(--muted)]">{label}</p>
    </div>
  );
}

function LevelCard() {
  const data = useLifeData();
  const copy = useCopy();
  const progress = getLevelProgress(data.profile?.total_xp || 0);
  return (
    <Panel title={copy.common.progressionCore}>
      <div className="relative overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--surface-muted)] p-5">
        <div className="absolute right-5 top-5 h-24 w-24 rounded-full bg-[var(--accent)] opacity-20 blur-3xl" />
        <div className="relative z-10">
          <p className="text-sm text-[var(--muted)]">{copy.common.totalXp}</p>
          <p className="mt-1 text-4xl font-semibold">{data.profile?.total_xp || 0}</p>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-[var(--surface-strong)]">
            <div className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)]" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="mt-3 text-sm text-[var(--muted)]">
            {progress.currentLevelXp}/{progress.xpNeeded} {copy.common.insideLevel} {progress.level}
          </p>
        </div>
      </div>
    </Panel>
  );
}

function CompactTask({ task }: { task: QuestTask }) {
  const data = useLifeData();
  const language = useAppLanguage();
  const done = taskDoneToday(task, data.taskLogs);
  const reward = getDifficultyReward(task.difficulty, language);
  return (
    <div className="flex items-center gap-3 rounded-[18px] border border-[var(--line)] bg-[var(--surface-muted)] p-3">
      <Button size="icon" variant={done ? "secondary" : "primary"} disabled={done} onClick={() => data.completeTask(task.id)}>
        <Check className="h-5 w-5" />
      </Button>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-semibold", done && "text-[var(--muted)] line-through")}>{task.title}</p>
        <p className="text-xs text-[var(--muted)]">{reward.label} - {reward.xp} XP - {prettyDate(task.deadline_at)}</p>
      </div>
    </div>
  );
}

function CompactHabit({ habit }: { habit: Habit }) {
  const data = useLifeData();
  const done = habitDoneToday(habit, data.habitLogs);
  const nextXp = habitXpForDifficulty(habit.difficulty || "standard") + habitBonusForStreak(habit.current_streak + 1);
  return (
    <div className="flex items-center gap-3 rounded-[18px] border border-[var(--line)] bg-[var(--surface-muted)] p-3">
      <Button size="icon" variant={done ? "secondary" : "primary"} disabled={done} onClick={() => data.completeHabit(habit.id)}>
        <Flame className="h-5 w-5" />
      </Button>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-semibold", done && "text-[var(--muted)] line-through")}>{habit.title}</p>
        <p className="text-xs text-[var(--muted)]">{habit.current_streak} streak - {nextXp} XP next</p>
      </div>
    </div>
  );
}

function QuestsView() {
  const data = useLifeData();
  const copy = useCopy();
  const language = useAppLanguage();
  const [taskEditor, setTaskEditor] = useState<QuestTask | null | "new">(null);
  const [goalEditor, setGoalEditor] = useState<GoalPeriod | null>(null);
  const activeTasks = data.tasks.filter((task) => task.status === "active");

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <Panel
        title={copy.common.todayObjectives}
        action={
          <Button size="sm" onClick={() => setTaskEditor("new")}>
            <Plus className="h-4 w-4" />
            {copy.common.new}
          </Button>
        }
      >
        <div className="grid gap-3">
          {activeTasks.length ? (
            activeTasks.map((task) => <TaskCard key={task.id} task={task} onEdit={() => setTaskEditor(task)} />)
          ) : (
            <EmptyState icon={Swords} title={copy.common.noExactXp} />
          )}
        </div>
      </Panel>

      <section className="grid gap-4">
        <Panel
          title={copy.common.goals}
          action={
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setGoalEditor("weekly")}>{copy.common.weeklyPeriod}</Button>
              <Button size="sm" onClick={() => setGoalEditor("monthly")}>{copy.common.monthly}</Button>
            </div>
          }
        >
          <div className="grid gap-3">
            {data.goals.length ? data.goals.map((goal) => <GoalCard key={goal.id} goal={goal} />) : <EmptyState icon={Trophy} title={copy.common.noGoals} />}
          </div>
        </Panel>
        <Panel title={copy.common.difficultyRewards}>
          <div className="grid gap-2">
            {(Object.keys(difficultyRewards) as Difficulty[]).map((difficulty) => {
              const item = getDifficultyReward(difficulty, language);
              return (
                <div key={difficulty} className="rounded-[16px] border border-[var(--line)] bg-[var(--surface-muted)] p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="text-sm font-semibold text-[var(--accent)]">{item.xp} XP</p>
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted)]">{item.description}</p>
                </div>
              );
            })}
          </div>
        </Panel>
      </section>

      <TaskModal open={taskEditor !== null} task={taskEditor === "new" ? null : taskEditor} onClose={() => setTaskEditor(null)} />
      <GoalModal period={goalEditor} onClose={() => setGoalEditor(null)} />
    </div>
  );
}

function TaskCard({ task, onEdit }: { task: QuestTask; onEdit: () => void }) {
  const data = useLifeData();
  const copy = useCopy();
  const language = useAppLanguage();
  const done = taskDoneToday(task, data.taskLogs);
  const reward = getDifficultyReward(task.difficulty, language);
  return (
    <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface-muted)] p-4">
      <div className="flex items-start gap-3">
        <Button size="icon" variant={done ? "secondary" : "primary"} disabled={done} onClick={() => data.completeTask(task.id)}>
          <Check className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={cn("text-base font-semibold", done && "text-[var(--muted)] line-through")}>{task.title}</h3>
            {task.is_pinned && <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">{copy.common.pinned}</span>}
          </div>
          {task.description && <p className="mt-1 text-sm text-[var(--muted)]">{task.description}</p>}
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-[var(--muted)]">
            <span className={cn("rounded-full bg-gradient-to-r px-3 py-1 text-white", reward.tone)}>{reward.label} - {reward.xp} XP</span>
            <span className="rounded-full bg-[var(--surface-strong)] px-3 py-1">{prettyDate(task.deadline_at)}</span>
            <span className="rounded-full bg-[var(--surface-strong)] px-3 py-1">{task.recurrence_rule?.frequency || copy.common.oneTime}</span>
          </div>
        </div>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" onClick={onEdit} aria-label="Edit quest"><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={() => data.duplicateTask(task.id)} aria-label="Duplicate quest"><Copy className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={() => data.archiveTask(task.id)} aria-label="Archive quest"><Archive className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  );
}

function TaskModal({ open, task, onClose }: { open: boolean; task: QuestTask | null; onClose: () => void }) {
  const data = useLifeData();
  const copy = useCopy();
  const language = useAppLanguage();
  const [title, setTitle] = useState(task?.title || "");
  const [description, setDescription] = useState(task?.description || "");
  const [difficulty, setDifficulty] = useState<Difficulty>(task?.difficulty || "standard");
  const [deadline, setDeadline] = useState(task?.deadline_at?.slice(0, 16) || "");
  const [category, setCategory] = useState(task?.category_id || "");
  const [recurrence, setRecurrence] = useState(task?.recurrence_rule?.frequency || "none");
  const [pinned, setPinned] = useState(Boolean(task?.is_pinned));
  const [notifyEnabled, setNotifyEnabled] = useState(false);
  const [notifyAt, setNotifyAt] = useState("09:00");

  useEffect(() => {
    setTitle(task?.title || "");
    setDescription(task?.description || "");
    setDifficulty(task?.difficulty || "standard");
    setDeadline(task?.deadline_at?.slice(0, 16) || "");
    setCategory(task?.category_id || "");
    setRecurrence(task?.recurrence_rule?.frequency || "none");
    setPinned(Boolean(task?.is_pinned));
    setNotifyEnabled(false);
    setNotifyAt(task?.deadline_at?.slice(11, 16) || "09:00");
  }, [task, open]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const selectedRule = recurrenceOptions.find((item) => item.frequency === recurrence) || { frequency: "none" as const };
    const savedTaskId = await data.upsertTask({
      id: task?.id,
      title,
      description,
      difficulty,
      deadline_at: deadline ? new Date(deadline).toISOString() : null,
      category_id: category || null,
      recurrence_rule: selectedRule,
      is_pinned: pinned
    });

    if (notifyEnabled) {
      const reminderSchedule: ReminderSchedule =
        selectedRule.frequency === "none"
          ? { type: "once", date: deadline ? deadline.slice(0, 10) : todayKey(), at: notifyAt }
          : {
              type: selectedRule.frequency === "weekly" || selectedRule.frequency === "custom" ? "weekly" : "daily",
              at: notifyAt,
              days: selectedRule.days
            };

      await data.upsertReminder({
        title,
        body: description || null,
        target_type: "task",
        target_id: savedTaskId || task?.id || null,
        schedule: reminderSchedule,
        sound: true,
        vibration: true,
        enabled: true
      });
    }
    onClose();
  }

  return (
    <Modal open={open} title={task ? `${copy.common.edit} ${copy.common.todayObjectives.toLowerCase()}` : copy.common.createObjective} onClose={onClose}>
      <form className="grid gap-4" onSubmit={save}>
        <Field label={copy.common.title}><Input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={140} /></Field>
        <Field label={copy.common.description}><TextArea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={copy.common.difficulty}>
            <Select lang={language} value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
              {(Object.keys(difficultyRewards) as Difficulty[]).map((key) => (
                <option key={key} value={key}>{getDifficultyReward(key, language).label} - {difficultyRewards[key].xp} XP</option>
              ))}
            </Select>
          </Field>
          <Field label={copy.common.deadline}><Input type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={copy.common.category}>
            <Select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">{copy.common.none}</option>
              {data.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          </Field>
          <Field label={copy.common.recurrence}>
            <Select value={recurrence} onChange={(event) => setRecurrence(event.target.value as RecurrenceRule["frequency"])}>
              <option value="none">{copy.common.oneTime}</option>
              <option value="daily">{copy.common.daily}</option>
              <option value="weekly">{copy.common.weekly}</option>
              <option value="custom">{copy.common.weekdays}</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-3 rounded-[16px] bg-[var(--surface-muted)] p-3">
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={notifyEnabled} onChange={(event) => setNotifyEnabled(event.target.checked)} />
            {copy.common.enableReminder}
          </label>
          {notifyEnabled && (
            <Field label={copy.common.reminderTime}>
              <Input type="time" value={notifyAt} onChange={(event) => setNotifyAt(event.target.value)} />
            </Field>
          )}
        </div>
        <label className="flex items-center gap-3 rounded-[16px] bg-[var(--surface-muted)] p-3 text-sm font-medium">
          <input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} />
          {copy.common.pinCommand}
        </label>
        <div className="flex justify-end gap-2">
          {task && (
            <Button type="button" variant="secondary" onClick={() => data.saveTemplate(task.title, "task", {
              title,
              description,
              difficulty,
              deadline_at: null,
              category_id: category || null,
              recurrence_rule: recurrenceOptions.find((item) => item.frequency === recurrence),
              is_pinned: pinned
            })}>
              <Save className="h-4 w-4" />
              {copy.common.saveTemplate}
            </Button>
          )}
          <Button type="submit"><Save className="h-4 w-4" />{copy.common.save}</Button>
        </div>
      </form>
    </Modal>
  );
}

function GoalModal({ period, onClose }: { period: GoalPeriod | null; onClose: () => void }) {
  const data = useLifeData();
  const copy = useCopy();
  const language = useAppLanguage();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState(1);
  const [difficulty, setDifficulty] = useState<Difficulty>("standard");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!period) return;
    await data.upsertGoal({ title, description, period, difficulty, target_value: target, is_pinned: true });
    setTitle("");
    setDescription("");
    setDifficulty("standard");
    onClose();
  }

  return (
    <Modal open={Boolean(period)} title={`${copy.common.newGoal} ${period === "monthly" ? copy.common.monthly.toLowerCase() : copy.common.weeklyPeriod.toLowerCase()}`} onClose={onClose}>
      <form className="grid gap-4" onSubmit={save}>
        <Field label={copy.common.title}><Input value={title} onChange={(event) => setTitle(event.target.value)} required /></Field>
        <Field label={copy.common.description}><TextArea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={copy.common.targetValue}><Input type="number" min={1} value={target} onChange={(event) => setTarget(Number(event.target.value))} /></Field>
          <Field label={copy.common.difficulty}>
            <Select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
              {(Object.keys(difficultyRewards) as Difficulty[]).map((key) => {
                const reward = getDifficultyReward(key, language);
                return (
                  <option key={key} value={key}>
                    {reward.label} - {goalXpForDifficulty(key, period || "weekly")} XP
                  </option>
                );
              })}
            </Select>
          </Field>
        </div>
        <Button type="submit"><Save className="h-4 w-4" />{copy.common.saveGoal}</Button>
      </form>
    </Modal>
  );
}

function GoalCard({ goal, compact = false }: { goal: ReturnType<typeof useLifeData>["goals"][number]; compact?: boolean }) {
  const data = useLifeData();
  const copy = useCopy();
  const language = useAppLanguage();
  const percent = Math.min(100, Math.round((Number(goal.current_value) / Number(goal.target_value)) * 100));
  const [value, setValue] = useState(Number(goal.current_value));
  const reward = getDifficultyReward(goal.difficulty || "standard", language);
  const goalXp = goalXpForDifficulty(goal.difficulty || "standard", goal.period);

  return (
    <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface-muted)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{goal.title}</p>
          {!compact && <p className="mt-1 text-xs text-[var(--muted)]">{reward.label} - {goalXp} XP auto</p>}
        </div>
        <Button size="icon" variant={goal.completed_at ? "secondary" : "primary"} disabled={Boolean(goal.completed_at)} onClick={() => data.completeGoal(goal.id)}>
          <Trophy className="h-4 w-4" />
        </Button>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-strong)]">
        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${percent}%` }} />
      </div>
      {!compact && !goal.completed_at && (
        <div className="mt-3 flex gap-2">
          <Input type="number" min={0} value={value} onChange={(event) => setValue(Number(event.target.value))} />
          <Button variant="secondary" onClick={() => data.updateGoalProgress(goal.id, value)}>{copy.common.update}</Button>
          <Button variant="ghost" onClick={() => data.archiveGoal(goal.id)} aria-label={copy.common.archiveGoal}><Archive className="h-4 w-4" /></Button>
        </div>
      )}
    </div>
  );
}

function HabitsView() {
  const data = useLifeData();
  const copy = useCopy();
  const [editor, setEditor] = useState<Habit | null | "new">(null);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <Panel
        title={copy.common.ritualTracker}
        action={
          <Button size="sm" onClick={() => setEditor("new")}>
            <Plus className="h-4 w-4" />
            {copy.common.habit}
          </Button>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {data.habits.length ? (
            data.habits.map((habit) => <HabitCard key={habit.id} habit={habit} onEdit={() => setEditor(habit)} />)
          ) : (
            <div className="md:col-span-2">
              <EmptyState icon={Flame} title={copy.common.noHabits} />
            </div>
          )}
        </div>
      </Panel>
      <Panel title={copy.common.completionRate}>
        <HabitSummary />
      </Panel>
      <HabitModal open={editor !== null} habit={editor === "new" ? null : editor} onClose={() => setEditor(null)} />
    </div>
  );
}

function HabitCard({ habit, onEdit }: { habit: Habit; onEdit: () => void }) {
  const data = useLifeData();
  const copy = useCopy();
  const language = useAppLanguage();
  const done = habitDoneToday(habit, data.habitLogs);
  const todayLog = data.habitLogs.find((log) => log.habit_id === habit.id && log.log_date === todayKey());
  const progress = Math.min(100, Math.round(((todayLog?.completed_count || 0) / habit.target_count) * 100));
  const reward = getDifficultyReward(habit.difficulty || "standard", language);
  const nextXp = habitXpForDifficulty(habit.difficulty || "standard") + habitBonusForStreak(habit.current_streak + 1);
  return (
    <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface-muted)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{habit.title}</h3>
            {habit.is_important && <span className="rounded-full bg-[color-mix(in_srgb,var(--danger)_18%,transparent)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--danger)]">{copy.common.important}</span>}
          </div>
          {habit.description && <p className="mt-1 text-sm text-[var(--muted)]">{habit.description}</p>}
        </div>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" onClick={onEdit} aria-label="Edit habit"><Pencil className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" onClick={() => data.duplicateHabit(habit.id)} aria-label="Duplicate habit"><Copy className="h-4 w-4" /></Button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <MiniStat label={copy.common.streak} value={habit.current_streak.toString()} />
        <MiniStat label={copy.common.best} value={habit.longest_streak.toString()} />
        <MiniStat label={reward.label} value={nextXp.toString()} />
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-strong)]">
        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-4 flex gap-2">
        <Button className="flex-1" disabled={done} onClick={() => data.completeHabit(habit.id)}>
          <Check className="h-4 w-4" />
          {done ? copy.common.done : copy.common.log}
        </Button>
        <Button variant="ghost" size="icon" onClick={() => data.archiveHabit(habit.id)} aria-label="Archive habit">
          <Archive className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] bg-[var(--surface-strong)] p-3 text-center">
      <p className="font-semibold">{value}</p>
      <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--subtle)]">{label}</p>
    </div>
  );
}

function HabitModal({ open, habit, onClose }: { open: boolean; habit: Habit | null; onClose: () => void }) {
  const data = useLifeData();
  const copy = useCopy();
  const language = useAppLanguage();
  const [title, setTitle] = useState(habit?.title || "");
  const [description, setDescription] = useState(habit?.description || "");
  const [difficulty, setDifficulty] = useState<Difficulty>(habit?.difficulty || "standard");
  const [frequency, setFrequency] = useState(habit?.schedule.frequency || "daily");
  const [days, setDays] = useState<number[]>(habit?.schedule.days || [1, 2, 3, 4, 5]);
  const [reminder, setReminder] = useState(habit?.reminder_times?.[0] || "07:40");
  const [target, setTarget] = useState(habit?.target_count || 1);
  const [important, setImportant] = useState(Boolean(habit?.is_important));
  const [resetOnMiss, setResetOnMiss] = useState(habit?.streak_rule?.resetOnMiss ?? true);

  useEffect(() => {
    setTitle(habit?.title || "");
    setDescription(habit?.description || "");
    setDifficulty(habit?.difficulty || "standard");
    setFrequency(habit?.schedule.frequency || "daily");
    setDays(habit?.schedule.days || [1, 2, 3, 4, 5]);
    setReminder(habit?.reminder_times?.[0] || "07:40");
    setTarget(habit?.target_count || 1);
    setImportant(Boolean(habit?.is_important));
    setResetOnMiss(habit?.streak_rule?.resetOnMiss ?? true);
  }, [habit, open]);

  function toggleDay(day: number) {
    setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort()));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const input: UpsertHabitInput = {
      id: habit?.id,
      title,
      description,
      schedule: { frequency: frequency as RecurrenceRule["frequency"], days: frequency === "daily" ? undefined : days },
      difficulty,
      reminder_times: reminder ? [reminder] : [],
      target_count: target,
      is_important: important,
      streak_rule: { graceDays: 0, resetOnMiss }
    };
    await data.upsertHabit(input);

    if (reminder) {
      await data.upsertReminder({
        title,
        body: description || null,
        target_type: "habit",
        target_id: habit?.id || null,
        schedule: { type: frequency === "weekly" || frequency === "custom" ? "weekly" : "daily", at: reminder, days },
        sound: true,
        vibration: true,
        enabled: true
      });
    }
    onClose();
  }

  return (
    <Modal open={open} title={habit ? copy.common.titleHabitEdit : copy.common.titleHabitNew} onClose={onClose}>
      <form className="grid gap-4" onSubmit={save}>
        <Field label={copy.common.title}><Input value={title} onChange={(event) => setTitle(event.target.value)} required /></Field>
        <Field label={copy.common.description}><TextArea value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
        <Field label={copy.common.difficulty}>
          <Select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
            {(Object.keys(difficultyRewards) as Difficulty[]).map((key) => {
              const reward = getDifficultyReward(key, language);
              return (
                <option key={key} value={key}>
                  {reward.label} - {habitXpForDifficulty(key)} XP
                </option>
              );
            })}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={copy.common.frequency}>
            <Select value={frequency} onChange={(event) => setFrequency(event.target.value as RecurrenceRule["frequency"])}>
              <option value="daily">{copy.common.daily}</option>
              <option value="weekly">{copy.common.selectedDays}</option>
              <option value="custom">{copy.common.customWeek}</option>
            </Select>
          </Field>
          <Field label={copy.common.reminderTimeShort}><Input type="time" value={reminder} onChange={(event) => setReminder(event.target.value)} /></Field>
        </div>
        {frequency !== "daily" && (
          <div className="grid grid-cols-7 gap-2">
            {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
              <button
                key={`${label}-${index}`}
                type="button"
                onClick={() => toggleDay(index)}
                className={cn("h-10 rounded-[12px] border border-[var(--line)] text-sm font-semibold", days.includes(index) ? "bg-[var(--accent)] text-white" : "bg-[var(--surface-muted)] text-[var(--muted)]")}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-1">
          <Field label={copy.common.targetCount}><Input type="number" min={1} max={20} value={target} onChange={(event) => setTarget(Number(event.target.value))} /></Field>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex items-center gap-3 rounded-[16px] bg-[var(--surface-muted)] p-3 text-sm font-medium">
            <input type="checkbox" checked={important} onChange={(event) => setImportant(event.target.checked)} />
            {copy.common.importantHabit}
          </label>
          <label className="flex items-center gap-3 rounded-[16px] bg-[var(--surface-muted)] p-3 text-sm font-medium">
            <input type="checkbox" checked={resetOnMiss} onChange={(event) => setResetOnMiss(event.target.checked)} />
            {copy.common.resetStreakMiss}
          </label>
        </div>
        <div className="flex justify-end gap-2">
          {habit && (
            <Button type="button" variant="secondary" onClick={() => data.saveTemplate(habit.title, "habit", {
              title,
              description,
              schedule: { frequency, days },
              difficulty,
              reminder_times: reminder ? [reminder] : [],
              target_count: target,
              is_important: important,
              streak_rule: { graceDays: 0, resetOnMiss }
            })}>
              <Save className="h-4 w-4" />
              {copy.common.saveTemplate}
            </Button>
          )}
          <Button type="submit"><Save className="h-4 w-4" />{copy.common.save}</Button>
        </div>
      </form>
    </Modal>
  );
}

function HabitSummary() {
  const data = useLifeData();
  const days = eachDayOfInterval({ start: subDays(new Date(), 13), end: new Date() });
  const chart = days.map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const scheduled = data.habits.filter((habit) => isScheduledTodayForDate(habit.schedule, day)).length;
    const completed = data.habitLogs.filter((log) => log.log_date === key && log.completed_at).length;
    return {
      day: format(day, "EEE"),
      completion: scheduled ? Math.round((completed / scheduled) * 100) : 0
    };
  });

  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chart}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="day" tickLine={false} axisLine={false} stroke="var(--muted)" />
          <YAxis tickLine={false} axisLine={false} stroke="var(--muted)" />
          <Tooltip contentStyle={{ background: "var(--surface-strong)", border: "1px solid var(--line)", borderRadius: 14 }} />
          <Bar dataKey="completion" radius={[8, 8, 0, 0]} fill="var(--accent)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function isScheduledTodayForDate(rule: RecurrenceRule | null, date: Date) {
  if (!rule || rule.frequency === "none" || rule.frequency === "daily") return true;
  if (rule.frequency === "monthly") return rule.days?.includes(date.getDate()) ?? date.getDate() === 1;
  return rule.days?.includes(date.getDay()) ?? true;
}

function StatsView() {
  const data = useLifeData();
  const copy = useCopy();
  const days = eachDayOfInterval({ start: subDays(new Date(), 29), end: new Date() });
  const chartData = days.map((day) => {
    const dayKey = format(day, "yyyy-MM-dd");
    return {
      date: format(day, "MMM d"),
      xp: data.xpEvents.filter((event) => event.created_at.startsWith(dayKey)).reduce((sum, event) => sum + event.amount, 0),
      tasks: data.taskLogs.filter((log) => log.occurrence_date === dayKey).length,
      habits: data.habitLogs.filter((log) => log.log_date === dayKey && log.completed_at).length
    };
  });
  const heatmapDays = eachDayOfInterval({ start: subDays(new Date(), 55), end: new Date() });
  const totalCompletedTasks = data.taskLogs.length;
  const totalCompletedHabits = data.habitLogs.filter((log) => log.completed_at).length;
  const missedEvents = data.xpEvents.filter((event) => event.amount < 0).length;

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Zap} label={copy.common.totalXpMetric} value={(data.profile?.total_xp || 0).toString()} />
        <Metric icon={Swords} label={copy.common.tasksCleared} value={totalCompletedTasks.toString()} />
        <Metric icon={Flame} label={copy.common.habitsCompleted} value={totalCompletedHabits.toString()} />
        <Metric icon={Shield} label={copy.common.lightPenalties} value={missedEvents.toString()} />
      </div>
      <Panel title={copy.common.monthlyProgression}>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="xpGradient" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.55} />
                  <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} stroke="var(--muted)" minTickGap={24} />
              <YAxis tickLine={false} axisLine={false} stroke="var(--muted)" />
              <Tooltip contentStyle={{ background: "var(--surface-strong)", border: "1px solid var(--line)", borderRadius: 14 }} />
              <Area dataKey="xp" stroke="var(--accent)" fill="url(#xpGradient)" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
        <Panel title={copy.common.consistencyHeatmap}>
          <div className="grid grid-cols-8 gap-2 sm:grid-cols-14">
            {heatmapDays.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const score = data.taskLogs.filter((log) => log.occurrence_date === key).length + data.habitLogs.filter((log) => log.log_date === key && log.completed_at).length;
              return (
                <div
                  key={key}
                  title={`${key}: ${score} completions`}
                  className="aspect-square rounded-[8px] border border-[var(--line)]"
                  style={{
                    background: score === 0 ? "var(--surface-muted)" : `color-mix(in srgb, var(--accent) ${Math.min(85, 20 + score * 15)}%, var(--surface-muted))`
                  }}
                />
              );
            })}
          </div>
        </Panel>
        <Panel title={copy.common.levelHistory}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.levelHistory.map((item) => ({ level: item.level, xp: item.total_xp }))}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="level" tickLine={false} axisLine={false} stroke="var(--muted)" />
                <YAxis tickLine={false} axisLine={false} stroke="var(--muted)" />
                <Tooltip contentStyle={{ background: "var(--surface-strong)", border: "1px solid var(--line)", borderRadius: 14 }} />
                <Line type="monotone" dataKey="xp" stroke="var(--accent-2)" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function SocialView() {
  const data = useLifeData();
  const copy = useCopy();
  const [username, setUsername] = useState("");
  const [guildName, setGuildName] = useState("");
  const [guildDescription, setGuildDescription] = useState("");
  const [invite, setInvite] = useState("");

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
      <Panel title={copy.common.leaderboard}>
        <div className="grid gap-2">
          {data.leaderboard.map((profile, index) => (
            <div key={profile.id} className="flex items-center gap-3 rounded-[16px] bg-[var(--surface-muted)] p-3">
              <div className="grid h-10 w-10 place-items-center rounded-[13px] bg-[var(--surface-strong)] font-semibold">{index + 1}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{profile.display_name || profile.username}</p>
                <p className="text-xs text-[var(--muted)]">{copy.common.level} {profile.level} - {profile.total_xp} XP</p>
              </div>
              <Flame className="h-4 w-4 text-[var(--accent)]" />
              <span className="text-sm font-semibold">{profile.longest_streak}</span>
            </div>
          ))}
        </div>
      </Panel>
      <section className="grid gap-4">
        <Panel title={copy.common.friends}>
          <form className="mb-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); data.sendFriendRequest(username); setUsername(""); }}>
            <Input placeholder={copy.common.username} value={username} onChange={(event) => setUsername(event.target.value)} />
            <Button type="submit" size="icon" aria-label={copy.common.addFriend}><Plus className="h-4 w-4" /></Button>
          </form>
          <div className="grid gap-2">
            {data.friends.map((friend) => {
              const other = friend.requester_id === data.profile?.id ? friend.addressee : friend.requester;
              const incoming = friend.addressee_id === data.profile?.id && friend.status === "pending";
              return (
                <div key={friend.id} className="flex items-center justify-between rounded-[16px] bg-[var(--surface-muted)] p-3">
                  <div>
                    <p className="text-sm font-semibold">{other?.display_name || other?.username || "Profile"}</p>
                    <p className="text-xs text-[var(--muted)]">{friend.status}</p>
                  </div>
                  {incoming && <Button size="sm" onClick={() => data.acceptFriendRequest(friend.id)}>{copy.common.accept}</Button>}
                </div>
              );
            })}
            {!data.friends.length && <EmptyState icon={Users} title={copy.common.addFriendsEmpty} />}
          </div>
        </Panel>
        <Panel title={copy.common.guilds}>
          <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); data.createGuild(guildName, guildDescription, true); setGuildName(""); setGuildDescription(""); }}>
            <Input placeholder={copy.common.guildName} value={guildName} onChange={(event) => setGuildName(event.target.value)} />
            <Input placeholder={copy.common.description} value={guildDescription} onChange={(event) => setGuildDescription(event.target.value)} />
            <Button type="submit"><Shield className="h-4 w-4" />{copy.common.createGuild}</Button>
          </form>
          <form className="mt-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); data.joinGuild(invite); setInvite(""); }}>
            <Input placeholder={copy.common.inviteCode} value={invite} onChange={(event) => setInvite(event.target.value)} />
            <Button type="submit" size="icon" aria-label={copy.common.joinGuild}><Plus className="h-4 w-4" /></Button>
          </form>
          <div className="mt-4 grid gap-2">
            {data.guilds.map((membership) => (
              <div key={membership.id} className="rounded-[16px] bg-[var(--surface-muted)] p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">{membership.guilds?.name}</p>
                    <p className="text-xs text-[var(--muted)]">{copy.common.code} {membership.guilds?.invite_code} - {membership.role}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => data.leaveGuild(membership.id)} aria-label="Leave guild"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </section>
    </div>
  );
}

function SettingsView() {
  const data = useLifeData();
  const copy = useCopy();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [profileDraft, setProfileDraft] = useState({
    display_name: data.profile?.display_name || "",
    username: data.profile?.username || "",
    bio: data.profile?.bio || "",
    avatar_url: data.profile?.avatar_url || "",
    profile_accent: data.profile?.profile_accent || "#9f6bff",
    language: data.profile?.language || "en",
    public_profile: data.profile?.public_profile ?? true
  });
  const [categoryName, setCategoryName] = useState("");
  const [categoryColor, setCategoryColor] = useState("#9f6bff");
  const [categoryIcon, setCategoryIcon] = useState("sparkles");
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderAt, setReminderAt] = useState("09:00");
  const [reminderType, setReminderType] = useState<ReminderSchedule["type"]>("daily");

  useEffect(() => {
    setProfileDraft({
      display_name: data.profile?.display_name || "",
      username: data.profile?.username || "",
      bio: data.profile?.bio || "",
      avatar_url: data.profile?.avatar_url || "",
      profile_accent: data.profile?.profile_accent || "#9f6bff",
      language: data.profile?.language || "en",
      public_profile: data.profile?.public_profile ?? true
    });
  }, [data.profile]);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    await data.updateProfile(profileDraft);
  }

  async function addCategory(event: FormEvent) {
    event.preventDefault();
    await data.createCategory(categoryName, categoryColor, categoryIcon);
    setCategoryName("");
  }

  async function addReminder(event: FormEvent) {
    event.preventDefault();
    await data.upsertReminder({
      title: reminderTitle,
      schedule: reminderType === "interval" ? { type: "interval", intervalMinutes: 60 } : { type: reminderType, at: reminderAt },
      sound: true,
      vibration: true,
      enabled: true
    });
    setReminderTitle("");
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
      <section className="grid gap-4">
        <Panel title={copy.settings.profile}>
          <form className="grid gap-4" onSubmit={saveProfile}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Display name"><Input value={profileDraft.display_name} onChange={(event) => setProfileDraft({ ...profileDraft, display_name: event.target.value })} /></Field>
              <Field label="Username"><Input value={profileDraft.username} onChange={(event) => setProfileDraft({ ...profileDraft, username: event.target.value })} /></Field>
            </div>
            <Field label="Bio"><TextArea value={profileDraft.bio} onChange={(event) => setProfileDraft({ ...profileDraft, bio: event.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Avatar URL"><Input value={profileDraft.avatar_url} onChange={(event) => setProfileDraft({ ...profileDraft, avatar_url: event.target.value })} /></Field>
              <Field label="Accent"><Input type="color" value={profileDraft.profile_accent} onChange={(event) => setProfileDraft({ ...profileDraft, profile_accent: event.target.value })} /></Field>
            </div>
            <Field label={copy.settings.language}>
              <Select value={profileDraft.language} onChange={(event) => setProfileDraft({ ...profileDraft, language: event.target.value as AppLanguage })}>
                {languages.map((language) => (
                  <option key={language.id} value={language.id}>{language.label}</option>
                ))}
              </Select>
            </Field>
            <label className="flex items-center gap-3 rounded-[16px] bg-[var(--surface-muted)] p-3 text-sm font-medium">
              <input type="checkbox" checked={profileDraft.public_profile} onChange={(event) => setProfileDraft({ ...profileDraft, public_profile: event.target.checked })} />
              {copy.settings.publicProfile}
            </label>
            <Button type="submit"><Save className="h-4 w-4" />{copy.settings.saveProfile}</Button>
          </form>
        </Panel>

        <Panel title={copy.settings.themes}>
          <div className="grid gap-3 sm:grid-cols-2">
            {themes.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => data.changeTheme(theme.id)}
                className={cn(
                  "rounded-[18px] border p-4 text-left transition hover:scale-[1.01]",
                  data.profile?.theme === theme.id ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface-muted))]" : "border-[var(--line)] bg-[var(--surface-muted)]"
                )}
              >
                <span className="mb-3 block h-8 w-8 rounded-full" style={{ background: theme.accent }} />
                <p className="font-semibold">{theme.name}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{theme.description}</p>
              </button>
            ))}
          </div>
        </Panel>

        <Panel title={copy.common.dashboardLayout}>
          <div className="grid gap-2">
            {data.widgets.map((widget) => (
              <div key={widget.id} className="flex items-center gap-2 rounded-[16px] bg-[var(--surface-muted)] p-3">
                <button className="flex-1 text-left text-sm font-semibold" onClick={() => data.toggleWidget(widget.id)}>
                  {widget.widget_key.replace(/_/g, " ")}
                  <span className="ml-2 text-xs text-[var(--muted)]">{widget.visible ? copy.common.visible : copy.common.hidden}</span>
                </button>
                <Button size="icon" variant="ghost" onClick={() => data.moveWidget(widget.id, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => data.moveWidget(widget.id, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        </Panel>
      </section>

      <section className="grid gap-4">
        <Panel title={copy.settings.notifications}>
          <div className="grid gap-3">
            <Button onClick={data.enableNotifications}><Bell className="h-4 w-4" />{copy.settings.enableDevice}</Button>
            <Button variant="secondary" onClick={data.sendTestNotification}><Zap className="h-4 w-4" />{copy.settings.sendTest}</Button>
            <form className="grid gap-3" onSubmit={addReminder}>
              <Field label={copy.common.reminderLabel}><Input value={reminderTitle} onChange={(event) => setReminderTitle(event.target.value)} required /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={copy.common.type}>
                  <Select value={reminderType} onChange={(event) => setReminderType(event.target.value as ReminderSchedule["type"])}>
                    <option value="daily">{copy.common.daily}</option>
                    <option value="weekly">{copy.common.weeklyPeriod}</option>
                    <option value="monthly">{copy.common.monthly}</option>
                    <option value="interval">{copy.common.interval}</option>
                  </Select>
                </Field>
                <Field label={copy.common.time}><Input type="time" value={reminderAt} onChange={(event) => setReminderAt(event.target.value)} /></Field>
              </div>
              <Button type="submit"><CalendarClock className="h-4 w-4" />{copy.common.createReminder}</Button>
            </form>
            {data.reminders.map((reminder) => (
              <div key={reminder.id} className="flex items-center justify-between rounded-[16px] bg-[var(--surface-muted)] p-3">
                <div>
                  <p className="text-sm font-semibold">{reminder.title}</p>
                  <p className="text-xs text-[var(--muted)]">{humanReminderSchedule(reminder.schedule)}</p>
                </div>
                <Button size="icon" variant="ghost" onClick={() => data.deleteReminder(reminder.id)} aria-label={copy.common.deleteReminder}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={copy.common.categories}>
          <form className="grid gap-3" onSubmit={addCategory}>
            <Input placeholder={copy.common.categoryName} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required />
            <div className="grid grid-cols-[1fr_56px] gap-3">
              <Input placeholder={copy.common.iconName} value={categoryIcon} onChange={(event) => setCategoryIcon(event.target.value)} />
              <Input type="color" value={categoryColor} onChange={(event) => setCategoryColor(event.target.value)} />
            </div>
            <Button type="submit"><Plus className="h-4 w-4" />{copy.common.addCategory}</Button>
          </form>
          <div className="mt-3 grid gap-2">
            {data.categories.map((category) => (
              <div key={category.id} className="flex items-center justify-between rounded-[16px] bg-[var(--surface-muted)] p-3">
                <span className="flex items-center gap-2 text-sm font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: category.color }} />{category.name}</span>
                <Button size="icon" variant="ghost" onClick={() => data.deleteCategory(category.id)} aria-label={copy.common.deleteCategory}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={copy.common.templatesData}>
          <div className="grid gap-2">
            {data.templates.map((template) => (
              <div key={template.id} className="flex items-center gap-2 rounded-[16px] bg-[var(--surface-muted)] p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{template.name}</p>
                  <p className="text-xs text-[var(--muted)]">{template.kind}</p>
                </div>
                <Button size="icon" variant="ghost" onClick={() => data.applyTemplate(template.id)} aria-label={copy.common.applyTemplate}><Copy className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => data.deleteTemplate(template.id)} aria-label={copy.common.deleteTemplate}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button variant="secondary" onClick={data.exportData}><Download className="h-4 w-4" />{copy.common.exportData}</Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" />{copy.common.importData}</Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) data.importData(file);
              }}
            />
          </div>
        </Panel>
      </section>
    </div>
  );
}

export default AppRoot;
