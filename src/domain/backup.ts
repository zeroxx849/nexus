/**
 * Backup file format and restore planning. Pure functions: no IndexedDB access here.
 */
import { z } from "zod";
import {
  DEFAULT_SETTINGS,
  REFERENCES,
  RECORD_SCHEMAS,
  SCHEMA_VERSION,
  Settings,
  TABLE_LABELS,
  TABLE_NAMES,
  emptyDataSet,
  type DataSet,
  type TableName,
} from "./schemas";

export const BACKUP_FORMAT = "nexus-backup";
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  app: { name: "Nexus" };
  settings: Settings;
  counts: Record<TableName, number>;
  data: DataSet;
}

export function buildBackup(data: DataSet, settings: Settings, now: Date = new Date()): BackupFile {
  const counts = Object.fromEntries(TABLE_NAMES.map((t) => [t, data[t].length])) as Record<
    TableName,
    number
  >;
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    app: { name: "Nexus" },
    settings,
    counts,
    data,
  };
}

const Envelope = z.object({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.number().int().positive(),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string(),
  settings: z.unknown().optional(),
  data: z.record(z.string(), z.unknown()),
});

/**
 * Upgrades raw backup data from an older schema version, one step at a time.
 * `MIGRATIONS[n]` converts version n data to version n + 1. Empty while there is
 * only schema version 1.
 */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  1: (data) => ({ ...data, masteryEvidence: Array.isArray(data["masteryEvidence"]) ? data["masteryEvidence"] : [] }),
  2: (data) => ({ ...data, revisionTasks: [], mistakes: [], studySessions: [] }),
  3: (data) => ({ ...data, revisionReviews: [] }),
};

export interface InvalidRecord {
  table: TableName;
  index: number;
  id: string | null;
  reason: string;
}

export interface ParsedBackup {
  exportedAt: string;
  schemaVersion: number;
  settings: Settings | null;
  data: DataSet;
  invalid: InvalidRecord[];
  /** Keys in the file's `data` that this version does not know. They are ignored. */
  unknownTables: string[];
}

export type ParseResult = { ok: true; backup: ParsedBackup } | { ok: false; error: string };

function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid record";
  const path = issue.path.join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

export function parseBackup(text: string): ParseResult {
  if (text.trim().length === 0) return { ok: false, error: "The file is empty." };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "The file is not valid JSON. It may be damaged or incomplete." };
  }
  const envelope = Envelope.safeParse(raw);
  if (!envelope.success) {
    return { ok: false, error: "This is not a Nexus backup file." };
  }
  const env = envelope.data;
  if (env.formatVersion > BACKUP_FORMAT_VERSION || env.schemaVersion > SCHEMA_VERSION) {
    return {
      ok: false,
      error: `This backup was made by a newer version of Nexus (schema ${env.schemaVersion}). Update the app, then try again.`,
    };
  }

  let rawData = env.data;
  for (let v = env.schemaVersion; v < SCHEMA_VERSION; v++) {
    const migrate = MIGRATIONS[v];
    if (!migrate) return { ok: false, error: `No upgrade path from backup schema ${v}.` };
    rawData = migrate(rawData);
  }

  const data = emptyDataSet();
  const invalid: InvalidRecord[] = [];
  for (const table of TABLE_NAMES) {
    const rows = rawData[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) {
      return { ok: false, error: `"${TABLE_LABELS[table]}" in this backup is not a list.` };
    }
    const seen = new Set<string>();
    const target = data[table] as unknown[];
    rows.forEach((row: unknown, index) => {
      const parsed = RECORD_SCHEMAS[table].safeParse(row);
      const rawId =
        typeof row === "object" && row !== null && "id" in row && typeof row.id === "string"
          ? row.id
          : null;
      if (!parsed.success) {
        invalid.push({ table, index, id: rawId, reason: describeIssue(parsed.error) });
      } else if (seen.has(parsed.data.id)) {
        invalid.push({ table, index, id: rawId, reason: "Duplicate id inside the backup" });
      } else {
        seen.add(parsed.data.id);
        target.push(parsed.data);
      }
    });
  }

  const settings = Settings.safeParse(env.settings);
  const known = new Set<string>(TABLE_NAMES);
  return {
    ok: true,
    backup: {
      exportedAt: env.exportedAt,
      schemaVersion: env.schemaVersion,
      settings: settings.success ? settings.data : null,
      data,
      invalid,
      unknownTables: Object.keys(rawData).filter((k) => !known.has(k)),
    },
  };
}

// ---------- Restore planning ----------

export type ConflictStrategy = "newer" | "local" | "backup";
export type RestoreMode = "merge" | "replace";

export interface TablePlan {
  inFile: number;
  added: number;
  unchanged: number;
  conflicts: number;
  /** Conflicts that will be overwritten with the backup's version. */
  overwritten: number;
  invalid: number;
}

export interface RestorePlan {
  mode: RestoreMode;
  tables: Record<TableName, TablePlan>;
  /** Records to write (merge) or the full new contents (replace). */
  toWrite: DataSet;
  totals: { added: number; unchanged: number; conflicts: number; overwritten: number; invalid: number };
  /** Records that would point at something that will not exist after the restore. */
  danglingReferences: string[];
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

type AnyRecord = { id: string; updatedAt: string };

export function planRestore(
  local: DataSet,
  backup: ParsedBackup,
  mode: RestoreMode,
  strategy: ConflictStrategy,
): RestorePlan {
  const tables = {} as Record<TableName, TablePlan>;
  const toWrite = emptyDataSet();
  const result = emptyDataSet(); // what each table will contain afterwards
  const totals = { added: 0, unchanged: 0, conflicts: 0, overwritten: 0, invalid: 0 };

  for (const table of TABLE_NAMES) {
    const incoming = backup.data[table] as AnyRecord[];
    const existing = local[table] as AnyRecord[];
    const byId = new Map(existing.map((r) => [r.id, r]));
    const plan: TablePlan = {
      inFile: incoming.length,
      added: 0,
      unchanged: 0,
      conflicts: 0,
      overwritten: 0,
      invalid: backup.invalid.filter((i) => i.table === table).length,
    };
    const write = toWrite[table] as AnyRecord[];
    const after = result[table] as AnyRecord[];

    if (mode === "replace") {
      plan.added = incoming.length;
      write.push(...incoming);
      after.push(...incoming);
    } else {
      const merged = new Map(byId);
      for (const record of incoming) {
        const current = byId.get(record.id);
        if (!current) {
          plan.added++;
          write.push(record);
          merged.set(record.id, record);
        } else if (stableStringify(current) === stableStringify(record)) {
          plan.unchanged++;
        } else {
          plan.conflicts++;
          const useBackup =
            strategy === "backup" ||
            (strategy === "newer" && record.updatedAt > current.updatedAt);
          if (useBackup) {
            plan.overwritten++;
            write.push(record);
            merged.set(record.id, record);
          }
        }
      }
      after.push(...merged.values());
    }
    tables[table] = plan;
    totals.added += plan.added;
    totals.unchanged += plan.unchanged;
    totals.conflicts += plan.conflicts;
    totals.overwritten += plan.overwritten;
    totals.invalid += plan.invalid;
  }

  return {
    mode,
    tables,
    toWrite,
    totals,
    danglingReferences: findDanglingReferences(result, toWrite),
  };
}

/** Lists references from `subset` records to ids missing from `all`. */
export function findDanglingReferences(all: DataSet, subset: DataSet = all): string[] {
  const ids = Object.fromEntries(
    TABLE_NAMES.map((t) => [t, new Set((all[t] as AnyRecord[]).map((r) => r.id))]),
  ) as Record<TableName, Set<string>>;
  const counts = new Map<string, number>();
  for (const table of TABLE_NAMES) {
    for (const record of subset[table] as unknown as Record<string, unknown>[]) {
      for (const ref of REFERENCES[table]) {
        const value = record[ref.field];
        const values = ref.many && Array.isArray(value) ? value : [value];
        for (const v of values) {
          if (typeof v === "string" && !ids[ref.table].has(v)) {
            const key = `${TABLE_LABELS[table]} → missing ${TABLE_LABELS[ref.table].toLowerCase()}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
      }
    }
  }
  return [...counts.entries()].map(([key, n]) => `${key} (${n})`);
}

export function backupFileName(now: Date = new Date()): string {
  const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return `nexus-backup-${stamp}.json`;
}

export { DEFAULT_SETTINGS };