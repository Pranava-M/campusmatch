import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
const KEY = "campusmatch.theme";

function read(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* storage can be unavailable */ }
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

let current: Theme = typeof document === "undefined" ? "light" : read();
const listeners = new Set<() => void>();

/** Puts the saved theme on <html> before the first paint. */
export function applyTheme(theme: Theme = current) {
  current = theme;
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  applyTheme(theme);
  try { localStorage.setItem(KEY, theme); } catch { /* not kept between visits */ }
  listeners.forEach((l) => l());
  window.setTimeout(() => root.classList.remove("theme-switching"), 380);
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => current,
    () => "light" as Theme,
  );
  return [theme, setTheme];
}

/** Colours that JavaScript draws with (charts, 3D, map strokes), matched to the theme. */
export function themeColors(theme: Theme) {
  return theme === "dark"
    ? { surface: "#111a2a", paper: "#0a101c", ink: "#e7ecf3", muted: "#8390a5", line: "#223049", lapis: "#5b7be6", grid: "#1c2940" }
    : { surface: "#ffffff", paper: "#f4f6f8", ink: "#14202e", muted: "#6b788c", line: "#dce1e7", lapis: "#2445a8", grid: "#eaedf1" };
}
