import type { ThemeId } from "@/lib/types";

export const themes: Array<{
  id: ThemeId;
  name: string;
  description: string;
  accent: string;
}> = [
  {
    id: "premium_minimal",
    name: "Premium Minimal",
    description: "Light, calm, Apple-inspired clarity.",
    accent: "#2563eb"
  },
  {
    id: "luxury_dark",
    name: "Luxury Dark",
    description: "Black glass, refined contrast, subtle gold.",
    accent: "#f5c76b"
  },
  {
    id: "solo_leveling",
    name: "Solo Leveling",
    description: "Dark purple, luminous rank progression.",
    accent: "#9f6bff"
  },
  {
    id: "discipline",
    name: "Discipline Mode",
    description: "Sharp, focused, masculine restraint.",
    accent: "#9cc66f"
  },
  {
    id: "dopamine_clean",
    name: "Dopamine Clean",
    description: "Balanced, quiet, recovery-friendly.",
    accent: "#0f766e"
  }
];

export function applyTheme(theme: ThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("life-os-theme", theme);
}
