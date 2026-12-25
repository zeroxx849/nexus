import { Link } from "@tanstack/react-router";
import { HardDrive, Menu, WifiOff } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { setupOfflineSupport, type OfflineStatus } from "@/lib/pwa";
import { BRAND_ICON as BrandIcon, NAV_ITEMS, TAGLINE } from "./nav";

const itemClass =
  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-sidebar-foreground/85 transition-all duration-200 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring";
const activeClass = "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-sm ring-1 ring-border/70";

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_4px_12px_oklch(0.25_0.03_60_/_0.16)]">
        <BrandIcon className="size-4.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold leading-tight tracking-[-0.035em] text-foreground">Nexus</p>
        <p className="mt-0.5 truncate text-[10px] leading-tight tracking-[0.015em] text-muted-foreground">{TAGLINE}</p>
      </div>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const click = onNavigate ? { onClick: onNavigate } : {};
  const groups = [
    { label: "Workspace", items: NAV_ITEMS.filter((item) => ["Dashboard", "My Syllabus", "Examinations", "Exam Results", "Resources"].includes(item.label)) },
    { label: "Learning intelligence", items: NAV_ITEMS.filter((item) => ["Learning Intelligence", "Weakness Radar", "Mistake Journal", "Active Learning", "Past Papers"].includes(item.label)) },
    { label: "Planning & history", items: NAV_ITEMS.filter((item) => ["Study Planner", "Revision", "Daily Briefing", "Focus Tracker", "Academic History"].includes(item.label)) },
    { label: "Preferences", items: NAV_ITEMS.filter((item) => item.label === "Settings") },
  ];
  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      {groups.map((group) => group.items.length > 0 && (
        <section key={group.label} className="space-y-1.5">
          <p className="px-3 pb-1 text-[9px] font-semibold uppercase tracking-[0.19em] text-muted-foreground/75">{group.label}</p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              if (item.kind === "active") {
                return (
                  <Link key={item.label} to={item.to} className={itemClass}
                    activeProps={{ className: activeClass }} activeOptions={{ exact: item.to === "/" }} {...click}>
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              }
              return (
                <Link key={item.label} to="/planned/$moduleId" params={{ moduleId: item.moduleId }}
                  className={cn(itemClass, "text-muted-foreground")} activeProps={{ className: activeClass }}
                  aria-label={`${item.label}, planned for Phase ${item.phase}`} {...click}>
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="shrink-0 rounded border border-border/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">P{item.phase}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </nav>
  );
}

function StorageNote() {
  const [online, setOnline] = useState(true);
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus | null>(null);
  useEffect(() => {
    let active = true;
    void setupOfflineSupport().then((status) => {
      if (active) setOfflineStatus(status);
    });
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      active = false;
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <div className="space-y-1 border-t border-sidebar-border px-2.5 pt-3 text-xs text-muted-foreground">
      <p className="flex items-center gap-1.5">
        <HardDrive className="size-3.5 shrink-0" aria-hidden />
        Data stays on this device
      </p>
      <p className="flex items-center gap-1.5" role="status">
        {!online && <WifiOff className="size-3.5 shrink-0" aria-hidden />}
        {offlineStatus === null && "Checking offline readiness…"}
        {offlineStatus?.state === "ready" && (online
          ? `Offline app shell ready · ${offlineStatus.warmed}/${offlineStatus.total} pages`
          : `Offline mode · ${offlineStatus.warmed}/${offlineStatus.total} pages warmed`)}
        {offlineStatus?.state === "partial" && (online
          ? `Offline cache partial · ${offlineStatus.warmed}/${offlineStatus.total} pages`
          : `Offline mode · Some pages may not open (${offlineStatus.warmed}/${offlineStatus.total})`)}
        {offlineStatus?.state === "disabled" && "Offline caching disabled in this environment"}
        {offlineStatus?.state === "unsupported" && "Offline caching unavailable in this browser"}
      </p>
      {online && offlineStatus?.state === "partial" && (
        <Button variant="ghost" size="sm" className="h-7 px-1 text-xs" onClick={() => {
          setOfflineStatus(null);
          void setupOfflineSupport().then(setOfflineStatus);
        }}>
          Retry offline setup
        </Button>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="nexus-surface min-h-screen text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-5 border-r border-sidebar-border bg-sidebar py-4 lg:flex">
        <div className="px-4">
          <Brand />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3">
          <NavList />
        </div>
        <div className="px-3">
          <StorageNote />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border/80 bg-background/90 px-4 backdrop-blur-xl lg:hidden">
        <Brand />
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Open navigation menu">
              <Menu aria-hidden />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-72 flex-col gap-4 bg-sidebar p-3">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetDescription className="sr-only">Move between sections of Nexus</SheetDescription>
            <Brand />
            <div className="min-h-0 flex-1 overflow-y-auto">
              <NavList onNavigate={() => setMenuOpen(false)} />
            </div>
            <StorageNote />
          </SheetContent>
        </Sheet>
      </header>

      <main id="main" className="lg:pl-[17rem]">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-7 lg:px-12 lg:py-10">{children}</div>
      </main>
    </div>
  );
}