import { PREF_KEYS, writePref } from "~/lib/preferences"

/** Light, dark, or follow the operating system. Saved in a cookie so the server renders the right one. */
export type Theme = "light" | "dark" | "system"

export const THEME_COOKIE = "theme"

export function parseTheme(value: string | null | undefined): Theme {
  return value === "light" || value === "dark" ? value : "system"
}

export function themeFromCookieHeader(header: string | null): Theme {
  const match = header?.match(/(?:^|;\s*)theme=([^;]*)/)
  return parseTheme(match?.[1])
}

/**
 * Runs in <head> before the page paints. The server can't know the OS setting,
 * so for "system" this sets the class from the media query and keeps it in sync.
 */
export const themeScript = `(() => {
  const html = document.documentElement;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    if (html.dataset.theme !== "system") return;
    html.classList.toggle("dark", mq.matches);
  };
  apply();
  mq.addEventListener("change", apply);
})();`

/** Whether the theme cookie is set, i.e. the server knows the choice. */
export function hasThemeCookie(): boolean {
  return /(?:^|;\s*)theme=/.test(document.cookie)
}

/** Switches the page right away and remembers the choice for a year (cookie and localStorage). */
export function applyTheme(theme: Theme) {
  const html = document.documentElement
  html.dataset.theme = theme
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  html.classList.toggle("dark", dark)
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`
  writePref(PREF_KEYS.theme, theme)
}
