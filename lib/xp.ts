import type { Difficulty } from "@/lib/types";

export const difficultyRewards: Record<Difficulty, { label: string; xp: number; tone: string; description: string }> = {
  trivial: {
    label: "Trivial",
    xp: 18,
    tone: "from-sky-400 to-cyan-300",
    description: "Small win. Best for quick maintenance."
  },
  standard: {
    label: "Standard",
    xp: 35,
    tone: "from-emerald-400 to-teal-300",
    description: "Normal daily objective."
  },
  demanding: {
    label: "Demanding",
    xp: 60,
    tone: "from-amber-400 to-orange-400",
    description: "Meaningful effort with clear impact."
  },
  heroic: {
    label: "Heroic",
    xp: 95,
    tone: "from-fuchsia-400 to-violet-500",
    description: "Deep work, courage, or major discipline."
  }
};

export function totalXpRequiredForLevel(level: number) {
  if (level <= 1) return 0;
  return Math.round(140 * Math.pow(level - 1, 1.72));
}

export function levelFromXp(totalXp: number) {
  let level = 1;
  while (totalXp >= totalXpRequiredForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

export function getLevelProgress(totalXp: number) {
  const level = levelFromXp(totalXp);
  const currentFloor = totalXpRequiredForLevel(level);
  const nextLevel = totalXpRequiredForLevel(level + 1);
  const currentLevelXp = Math.max(0, totalXp - currentFloor);
  const xpNeeded = Math.max(1, nextLevel - currentFloor);
  const percent = Math.min(100, Math.round((currentLevelXp / xpNeeded) * 100));

  return {
    level,
    currentFloor,
    nextLevel,
    currentLevelXp,
    xpNeeded,
    remaining: Math.max(0, nextLevel - totalXp),
    percent
  };
}

export function habitBonusForStreak(streak: number) {
  if (streak <= 1) return 0;
  return Math.min(25, Math.floor(streak / 3) * 5);
}

export function disciplineLabel(score: number) {
  if (score >= 92) return "Elite";
  if (score >= 78) return "Locked In";
  if (score >= 62) return "Stable";
  if (score >= 42) return "Rebuilding";
  return "Recovery Mode";
}
