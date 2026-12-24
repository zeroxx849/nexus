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
  to: "/" | "/syllabus" | "/examinations" | "/resources" | "/settings";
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
  {
    kind: "planned",
    label: "Study Planner",
    icon: CalendarDays,
    moduleId: "study-planner",
    phase: 2,
    summary: "Plan study sessions against your syllabus and upcoming examinations.",
    dependsOn: "It will build on the subjects, topics and examination dates you record now.",
  },
  {
    kind: "planned",
    label: "Learning Intelligence",
    icon: Brain,
    moduleId: "learning-intelligence",
    phase: 2,
    summary: "Track evidence of how well you understand each topic and objective.",
    dependsOn: "It will attach evidence to the topics and learning objectives in My Syllabus.",
  },
  {
    kind: "planned",
    label: "Revision",
    icon: RefreshCcw,
    moduleId: "revision",
    phase: 2,
    summary: "Schedule and record revision of topics you have already studied.",
    dependsOn: "It will use your topics and their prerequisite links.",
  },
  {
    kind: "planned",
    label: "Weakness Radar",
    icon: Radar,
    moduleId: "weakness-radar",
    phase: 2,
    summary: "Surface the topics that most need attention, based on recorded evidence.",
    dependsOn: "It needs mastery evidence and mistakes, which are not collected yet.",
  },
  {
    kind: "planned",
    label: "Mistake Journal",
    icon: NotebookPen,
    moduleId: "mistake-journal",
    phase: 2,
    summary: "Record mistakes, their causes and corrections, linked to topics.",
    dependsOn: "It will link each mistake to a topic in My Syllabus.",
  },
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