import type { AppLanguage, Difficulty, GoalPeriod } from "@/lib/types";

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

export const difficultyText: Record<AppLanguage, Record<Difficulty, { label: string; description: string }>> = {
  fr: {
    trivial: {
      label: "Simple",
      description: "Petite action. Parfait pour l'entretien quotidien."
    },
    standard: {
      label: "Normal",
      description: "Objectif classique avec un effort clair."
    },
    demanding: {
      label: "Exigeant",
      description: "Effort important avec un vrai impact."
    },
    heroic: {
      label: "Heroique",
      description: "Travail profond, courage ou discipline majeure."
    }
  },
  en: {
    trivial: {
      label: "Simple",
      description: "Small win. Best for quick maintenance."
    },
    standard: {
      label: "Standard",
      description: "Normal daily objective."
    },
    demanding: {
      label: "Demanding",
      description: "Meaningful effort with clear impact."
    },
    heroic: {
      label: "Heroic",
      description: "Deep work, courage, or major discipline."
    }
  },
  es: {
    trivial: {
      label: "Simple",
      description: "Accion pequena. Ideal para mantenimiento diario."
    },
    standard: {
      label: "Normal",
      description: "Objetivo diario clasico."
    },
    demanding: {
      label: "Exigente",
      description: "Esfuerzo importante con impacto claro."
    },
    heroic: {
      label: "Heroico",
      description: "Trabajo profundo, valor o gran disciplina."
    }
  }
};

export function getDifficultyReward(difficulty: Difficulty, language: AppLanguage = "en") {
  return {
    ...difficultyRewards[difficulty],
    ...difficultyText[language][difficulty]
  };
}

export function habitXpForDifficulty(difficulty: Difficulty) {
  return Math.round(difficultyRewards[difficulty].xp * 0.62);
}

export function goalXpForDifficulty(difficulty: Difficulty, period: GoalPeriod) {
  const multiplier = period === "monthly" ? 5.2 : 2.1;
  return Math.round(difficultyRewards[difficulty].xp * multiplier);
}

export function penaltyForDifficulty(difficulty: Difficulty) {
  if (difficulty === "heroic") return 12;
  if (difficulty === "demanding") return 8;
  if (difficulty === "standard") return 5;
  return 2;
}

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
