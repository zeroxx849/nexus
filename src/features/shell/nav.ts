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
  to: "/" | "/syllabus" | "/learning-intelligence" | "/study-system" | "/examinations" | "/resources" | "/settings";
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
  {
    kind: "planned",
    label: "Past Papers",
    icon: FileStack,
    moduleId: "past-papers",
    phase: 3,
    summary: "Catalogue past papers and questions and map them to topics.",
    dependsOn: "It will link papers to your subjects and examinations.",
  },
  {
    kind: "planned",
    label: "Focus Tracker",
    icon: Timer,
    moduleId: "focus-tracker",
    phase: 3,
    summary: "Time focused study sessions and record what was covered.",
    dependsOn: "It will build on the Study Planner from Phase 2.",
  },
  { kind: "active", label: "Resources", icon: Library, to: "/resources" },
  {
    kind: "planned",
    label: "Academic History",
    icon: History,
    moduleId: "academic-history",
    phase: 3,
    summary: "A long-term record of milestones and results across academic years.",
    dependsOn: "Archived years and subjects are kept now so this history can be built later.",
  },
  { kind: "active", label: "Settings", icon: Settings, to: "/settings" },
];

export const PLANNED_MODULES = NAV_ITEMS.filter(
  (item): item is PlannedNavItem => item.kind === "planned",
);

export const BRAND_ICON = GraduationCap;
export const TAGLINE = "Understand. Plan. Execute. Improve.";