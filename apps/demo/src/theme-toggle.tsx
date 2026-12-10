import { MoonIcon } from "./components/icons/moon";
import { SunIcon } from "./components/icons/sun";
import { useTheme } from "./theme-context";

/** The square icon button used in the site header: the theme toggle and the GitHub link. */
export const HEADER_ICON_BUTTON =
  "hit-44 pressable border-border-primary bg-bg-tertiary text-text-muted hover:text-text-secondary flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-[color,background,border-color] duration-150";

export const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      className={`${HEADER_ICON_BUTTON} ms-1 cursor-pointer`}
      onClick={toggleTheme}
      type="button"
    >
      {/* Both icons render; styles.css shows the one for the current data-theme from first paint. */}
      <SunIcon aria-hidden className="theme-icon-sun icon-flex-none flex size-[1cap]" size={15} />
      <MoonIcon aria-hidden className="theme-icon-moon icon-flex-none flex size-[1cap]" size={15} />
    </button>
  );
};
