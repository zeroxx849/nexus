import { createFileRoute } from "@tanstack/react-router";
import { Download, HardDrive, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { PageHeader, Section, DataState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useLive } from "@/data/use-live";
import { countAll, readAllData } from "@/data/repository";
import { applyRestore, createBackup, eraseAllData, markBackupExported } from "@/data/backup-io";
import { getMeta, loadSettings, saveSettings } from "@/data/settings";
import { backupFileName, parseBackup, planRestore } from "@/domain/backup";
import { DATE_FORMATS, NUMBER_SYSTEMS, THEMES, type Settings } from "@/domain/schemas";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings · Nexus" }, { name: "description", content: "Manage local data, settings and backups." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const data=useLive(async()=>{const [counts,settings,lastBackup,lastRestore]=await Promise.all([countAll(),loadSettings(),getMeta<string>("lastBackupAt"),getMeta<string>("lastRestoreAt")]);return {counts,settings,lastBackup,lastRestore};},[]);
  const [confirmErase,setConfirmErase]=useState(false);
  const [restore,setRestore]=useState<{file:File;backup:NonNullable<Extract<ReturnType<typeof parseBackup>,{ok:true}>["backup"]>}|null>(null);
  const [restoreError,setRestoreError]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const total=Object.values(data.data?.counts??{}).reduce((sum,n)=>sum+n,0);

  const exportBackup=async()=>{
    try {
      const backup=await createBackup();
      const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
      const url=URL.createObjectURL(blob);
      const anchor=document.createElement("a");
      anchor.href=url;anchor.download=backupFileName();anchor.click();
      URL.revokeObjectURL(url);
      await markBackupExported();
      toast.success("Backup exported. Keep a copy somewhere safe.");
    } catch(e) { toast.error(e instanceof Error?e.message:"Could not create backup."); }
  };

  const readRestore=async(file?:File)=>{
    setRestore(null);setRestoreError(null);
    if(!file)return;
    if(file.size>25*1024*1024){setRestoreError("This file is larger than the 25 MB backup limit.");return;}
    const result=parseBackup(await file.text());
    if(!result.ok){setRestoreError(result.error);return;}
    if(result.backup.invalid.length){setRestoreError(`The backup contains ${result.backup.invalid.length} invalid record(s). Nothing was restored. Export a fresh backup from the source device.`);return;}
    const local=await readAllData();
    const plan=planRestore(local,result.backup,"replace","backup");
    if(plan.danglingReferences.length){setRestoreError("The backup contains broken links between records. Nothing was restored.");return;}
    setRestore({file,backup:result.backup});
  };

  const doRestore=async()=>{
    if(!restore)return;
    const local=await readAllData();
    const plan=planRestore(local,restore.backup,"replace","backup");
    await applyRestore(plan,restore.backup);
    setRestore(null);toast.success("Backup restored to this device.");
  };

  const updateSetting=async<K extends keyof Settings>(key:K,value:Settings[K])=>{
    if(!data.data)return;
    const next={...data.data.settings,[key]:value};
    try{await saveSettings(next);toast.success("Settings saved.");}catch(e){toast.error(e instanceof Error?e.message:"Could not save settings.");}
  };

  return <div className="space-y-6">
    <PageHeader title="Settings" eyebrow="CONTROL CENTRE" description="Your academic records stay in this browser. Back up important data regularly."/>
    <DataState loading={data.loading} error={data.error}/>
    {data.data && <>
      <Section title="Local data status" description="A count of records stored in this browser's IndexedDB database.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border p-4"><HardDrive className="size-4 text-muted-foreground"/><p className="mt-2 text-2xl font-semibold tabular-nums">{total}</p><p className="text-xs text-muted-foreground">Academic records</p></div>
          <div className="rounded-lg border p-4"><ShieldCheck className="size-4 text-muted-foreground"/><p className="mt-2 text-sm font-semibold">On this device</p><p className="text-xs text-muted-foreground">No Nexus academic database server is used.</p></div>
          <div className="rounded-lg border p-4"><Download className="size-4 text-muted-foreground"/><p className="mt-2 text-sm font-semibold">{data.data.lastBackup?new Date(data.data.lastBackup).toLocaleString():"No backup recorded"}</p><p className="text-xs text-muted-foreground">Last backup export</p></div>
        </div>
      </Section>
      <Section title="Preferences" description="Calendar dates remain stored as Gregorian dates; the time zone controls local day calculations.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm"><span className="font-medium">Time zone</span><input className="h-10 w-full rounded-md border bg-background px-3" defaultValue={data.data.settings.timeZone} onBlur={e=>void updateSetting("timeZone",e.currentTarget.value)} placeholder="Asia/Kathmandu"/></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Number display</span><select className="h-10 w-full rounded-md border bg-background px-3" value={data.data.settings.numberSystem} onChange={e=>void updateSetting("numberSystem",e.target.value as Settings["numberSystem"])}>{NUMBER_SYSTEMS.map(v=><option key={v} value={v}>{v==="deva"?"Devanagari (०१२३)":"Western (0123)"}</option>)}</select><span className="text-xs text-muted-foreground">Changes display digits only. Stored dates and academic records remain unchanged.</span></label><label className="space-y-1.5 text-sm"><span className="font-medium">Date format</span><select className="h-10 w-full rounded-md border bg-background px-3" value={data.data.settings.dateFormat} onChange={e=>void updateSetting("dateFormat",e.target.value as Settings["dateFormat"])}>{DATE_FORMATS.map(v=><option key={v} value={v}>{v}</option>)}</select></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Theme</span><select className="h-10 w-full rounded-md border bg-background px-3" value={data.data.settings.theme} onChange={e=>void updateSetting("theme",e.target.value as Settings["theme"])}>{THEMES.map(v=><option key={v} value={v}>{v.charAt(0).toUpperCase()+v.slice(1)}</option>)}</select></label>
        </div>
      </Section>
      <Section title="Backup and restore" description="Backups are portable JSON files. Restoring replaces the current academic records on this device.">
        <div className="flex flex-wrap gap-2"><Button onClick={()=>void exportBackup()}><Download className="size-4"/> Export backup</Button><label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Upload className="size-4"/> Choose backup<input className="sr-only" type="file" accept=".json,application/json" onChange={e=>void readRestore(e.currentTarget.files?.item(0) ?? undefined)}/></label></div>
        {data.data.lastRestore && <p className="mt-3 text-xs text-muted-foreground">Last restore: {new Date(data.data.lastRestore).toLocaleString()}</p>}
        {restoreError && <p role="alert" className="mt-3 text-sm text-destructive">{restoreError}</p>}
        {restore && <div className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-4"><p className="font-medium">Backup ready: {restore.file.name}</p><p className="mt-1 text-sm text-muted-foreground">Validated backup from {new Date(restore.backup.exportedAt).toLocaleString()}. This will replace {total} existing record(s) on this device.</p><div className="mt-3 flex gap-2"><Button disabled={busy} onClick={()=>{setBusy(true);void doRestore().catch(e=>toast.error(e instanceof Error?e.message:"Restore failed.")).finally(()=>setBusy(false));}}>Restore and replace</Button><Button variant="outline" onClick={()=>setRestore(null)}>Cancel</Button></div></div>}
      </Section>
      <Section title="Erase local data" description="This permanently removes academic records and settings from this browser. Export a backup first if you may need them later.">
        <Button variant="destructive" onClick={()=>setConfirmErase(true)}><Trash2 className="size-4"/> Erase all local data</Button>
      </Section>
    </>}
    {confirmErase && <ConfirmDialog title="Erase all Nexus data?" description="This permanently deletes every academic record and saved preference from this browser. This cannot be undone unless you have a backup." confirmLabel="Erase data" destructive requireText="ERASE" onClose={()=>setConfirmErase(false)} onConfirm={async()=>{await eraseAllData();toast.success("All local Nexus data erased.");}}/>}
  </div>;
}
