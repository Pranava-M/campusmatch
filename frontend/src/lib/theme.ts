import { useSyncExternalStore } from "react";

/** What the person chose. "system" follows the device. */
export type ThemeChoice = "light" | "dark" | "system";
/** What is actually on screen. */
export type Theme = "light" | "dark";
export type MotionChoice = "full" | "reduced";

const THEME_KEY = "campusmatch.theme";
const MOTION_KEY = "campusmatch.motion";

function stored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    if (v && (allowed as readonly string[]).includes(v)) return v as T;
  } catch { /* storage can be unavailable */ }
  return fallback;
}

const media = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
let choice: ThemeChoice = typeof document === "undefined" ? "system" : stored(THEME_KEY, ["light", "dark", "system"] as const, "system");
let motion: MotionChoice = typeof document === "undefined" ? "full" : stored(MOTION_KEY, ["full", "reduced"] as const, "full");
const listeners = new Set<() => void>();
const resolve = (c: ThemeChoice): Theme => (c === "system" ? (media?.matches ? "dark" : "light") : c);
let current: Theme = resolve(choice);

function paint(animate: boolean) {
  const root = document.documentElement;
  if (animate) root.classList.add("theme-switching");
  root.dataset.theme = current;
  root.dataset.motion = motion;
  if (animate) window.setTimeout(() => root.classList.remove("theme-switching"), 380);
}

function emit() { listeners.forEach((l) => l()); }

media?.addEventListener?.("change", () => {
  if (choice !== "system") return;
  current = resolve(choice);
  paint(true);
  emit();
});

/** Puts the saved look on <html> before the first paint. */
export function applyTheme() { paint(false); }

export function setThemeChoice(next: ThemeChoice) {
  choice = next;
  current = resolve(next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* kept for this visit only */ }
  paint(true);
  emit();
}

export function setMotionChoice(next: MotionChoice) {
  motion = next;
  try { localStorage.setItem(MOTION_KEY, next); } catch { /* kept for this visit only */ }
  paint(false);
  emit();
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The theme on screen, and a setter that picks light or dark outright. */
export function useTheme(): [Theme, (t: ThemeChoice) => void] {
  const theme = useSyncExternalStore(subscribe, () => current, () => "light" as Theme);
  return [theme, setThemeChoice];
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, () => choice, () => "system" as ThemeChoice);
}

export function useMotionChoice(): MotionChoice {
  return useSyncExternalStore(subscribe, () => motion, () => "full" as MotionChoice);
}

/** Colours that JavaScript draws with (charts, 3D, map strokes), matched to the theme. */
export function themeColors(theme: Theme) {
  return theme === "dark"
    ? { surface: "#111a2a", paper: "#0a101c", ink: "#e7ecf3", muted: "#8390a5", line: "#223049", lapis: "#5b7be6", grid: "#1c2940" }
    : { surface: "#ffffff", paper: "#f4f6f8", ink: "#14202e", muted: "#6b788c", line: "#dce1e7", lapis: "#2445a8", grid: "#eaedf1" };
}
