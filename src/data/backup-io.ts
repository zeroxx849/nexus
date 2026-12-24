import { buildBackup, type BackupFile, type ParsedBackup, type RestorePlan } from "@/domain/backup";
import { SCHEMA_VERSION, TABLE_NAMES } from "@/domain/schemas";
import { getDb } from "./db";
import { readAllData } from "./repository";
import { loadSettings, saveSettings, setMeta } from "./settings";

export async function createBackup(): Promise<BackupFile> {
  const [data, settings] = await Promise.all([readAllData(), loadSettings()]);
  return buildBackup(data, settings);
}

export async function markBackupExported(): Promise<void> {
  await setMeta("lastBackupAt", new Date().toISOString());
}

/** Applies a restore plan atomically: either everything is written or nothing is. */
export async function applyRestore(plan: RestorePlan, backup: ParsedBackup): Promise<void> {
  const db = getDb();
  const tables = [...TABLE_NAMES.map((t) => db.records(t)), db.meta];
  await db.transaction("rw", tables, async () => {
    for (const table of TABLE_NAMES) {
      const store = db.table(table);
      if (plan.mode === "replace") await store.clear();
      await store.bulkPut(plan.toWrite[table]);
    }
    if (plan.mode === "replace" && backup.settings) await saveSettings(backup.settings);
    await setMeta("lastRestoreAt", new Date().toISOString());
  });
}

/** Removes every academic record and setting from this device. */
export async function eraseAllData(): Promise<void> {
  const db = getDb();
  const tables = [...TABLE_NAMES.map((t) => db.records(t)), db.meta];
  await db.transaction("rw", tables, async () => {
    for (const table of TABLE_NAMES) await db.table(table).clear();
    await db.meta.clear();
    await db.meta.bulkAdd([
      { key: "schemaVersion", value: SCHEMA_VERSION },
      { key: "createdAt", value: new Date().toISOString() },
    ]);
  });
}