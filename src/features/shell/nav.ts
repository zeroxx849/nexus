import {
  BookOpen,
  Brain,
  CalendarClock,
  CalendarDays,
  FileStack,
  GraduationCap,
  History,
  LayoutDashboard,
  Library,
  NotebookPen,
  Radar,
  RefreshCcw,
  Settings,
  Timer,
  type LucideIcon,
} from "lucide-react";

export interface ActiveNavItem {
  kind: "active";
  label: string;
  icon: LucideIcon;
  to: "/" | "/syllabus" | "/learning-intelligence" | "/study-system" | "/examinations" | "/resources" | "/settings" | "/advanced-learning" | "/academic-insights";
}
export interface PlannedNavItem {
  kind: "planned";
  label: string;
  icon: LucideIcon;
  moduleId: string;
  phase: 2 | 3;
  summary: string;
  dependsOn: string;
}
export type NavItem = ActiveNavItem | PlannedNavItem;

/** Navigation in product order. Planned modules open an explanation page, not a mock-up. */
export const NAV_ITEMS: NavItem[] = [
  { kind: "active", label: "Dashboard", icon: LayoutDashboard, to: "/" },
  { kind: "active", label: "My Syllabus", icon: BookOpen, to: "/syllabus" },
  { kind: "active", label: "Study Planner", icon: CalendarDays, to: "/study-system" },
  { kind: "active", label: "Learning Intelligence", icon: Brain, to: "/learning-intelligence" },
  { kind: "active", label: "Revision", icon: RefreshCcw, to: "/study-system" },
  { kind: "active", label: "Weakness Radar", icon: Radar, to: "/study-system" },
  { kind: "active", label: "Mistake Journal", icon: NotebookPen, to: "/study-system" },
  { kind: "active", label: "Examinations", icon: CalendarClock, to: "/examinations" },
  { kind: "active", label: "Active Learning", icon: Brain, to: "/advanced-learning" },
  { kind: "active", label: "Exam Results", icon: BookOpenCheck, to: "/academic-insights" },
  { kind: "active", label: "Daily Briefing", icon: CalendarDays, to: "/academic-insights" },
  { kind: "active", label: "Focus Tracker", icon: Timer, to: "/academic-insights" },
  {
    kind: "planned",
  { kind: "active", label: "Resources", icon: Library, to: "/resources" },
  { kind: "active", label: "Academic History", icon: History, to: "/academic-insights" },
  {
    kind: "planned",
  { kind: "active", label: "Settings", icon: Settings, to: "/settings" },
];

export const PLANNED_MODULES = NAV_ITEMS.filter(
  (item): item is PlannedNavItem => item.kind === "planned",
);

export const BRAND_ICON = GraduationCap;
export const TAGLINE = "Understand. Plan. Execute. Improve.";