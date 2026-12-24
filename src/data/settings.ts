import { DEFAULT_SETTINGS, Settings } from "@/domain/schemas";
import { isValidTimeZone } from "@/domain/dates";
import { getDb } from "./db";

export async function loadSettings(): Promise<Settings> {
  const row = await getDb().meta.get("settings");
  const parsed = Settings.safeParse(row?.value);
  if (!parsed.success || !isValidTimeZone(parsed.data.timeZone)) return DEFAULT_SETTINGS;
  return parsed.data;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const parsed = Settings.parse(settings);
  if (!isValidTimeZone(parsed.timeZone)) throw new Error("Unknown time zone");
  await getDb().meta.put({ key: "settings", value: parsed });
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const row = await getDb().meta.get(key);
  return (row?.value as T | undefined) ?? null;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await getDb().meta.put({ key, value });
}