import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadSettings } from "@/data/settings";
import { useLive } from "@/data/use-live";
import { formatIsoDate, todayInZone } from "@/domain/dates";
import { DEFAULT_SETTINGS, type Settings } from "@/domain/schemas";

interface AppContextValue {
  settings: Settings;
  /** Today's date (`YYYY-MM-DD`) in the configured time zone. */
  today: string;
  formatDate: (iso: string | null) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { data } = useLive(loadSettings, []);
  const settings = data ?? DEFAULT_SETTINGS;
  const [now, setNow] = useState(() => new Date());

  // Keep "today" correct across midnight and when the tab is reopened.
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [settings.theme]);

  const today = todayInZone(settings.timeZone, now);
  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      today,
      formatDate: (iso) => formatIsoDate(iso, settings.dateFormat, settings.numberSystem),
    }),
    [settings, today],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}