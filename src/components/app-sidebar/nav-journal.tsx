"use client";

import {
  CalendarDays,
  CalendarRange,
  CalendarFold,
  Gauge,
  Repeat,
  Sparkles,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useToday } from "@/components/journal/use-today";
import {
  isAlias,
  keyFor,
  PERIOD_ALIASES,
  parsePeriod,
  type JournalKind,
} from "@/lib/journal/period";

const ITEMS: {
  alias: string;
  kind: JournalKind;
  label: string;
  icon: LucideIcon;
}[] = [
  { alias: "today", kind: "day", label: "Today", icon: CalendarDays },
  { alias: "this-week", kind: "week", label: "This week", icon: CalendarRange },
  {
    alias: "this-month",
    kind: "month",
    label: "This month",
    icon: CalendarFold,
  },
];

/** Pages that aren't a day, week or month. */
const PAGES: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/journal/repeating", label: "Repeating tasks", icon: Repeat },
  { href: "/reflections", label: "Reflections", icon: Sparkles },
  {
    href: "/manifestations",
    label: "Manifestations",
    icon: WandSparkles,
  },
  { href: "/trackers", label: "Trackers", icon: Gauge },
];

/**
 * Which item is open: "Today" only on today's page, not on any day. Until
 * the device's date is known, an alias URL is the only certain match.
 */
function activeKind(
  pathname: string,
  today: string | null,
): JournalKind | null {
  const match = /^\/journal\/([^/]+)/.exec(pathname);
  if (!match) return null;
  const key = decodeURIComponent(match[1]);
  if (isAlias(key)) return PERIOD_ALIASES[key];
  const period = parsePeriod(key);
  if (!period || !today) return null;
  return keyFor(period.kind, today) === period.key ? period.kind : null;
}

/**
 * Links go to /journal/today etc., which resolve on the device. That keeps
 * the server-rendered sidebar identical to the browser's at any hour.
 */
export function NavJournal() {
  const pathname = usePathname();
  const today = useToday();
  const { setOpenMobile } = useSidebar();
  const kind = activeKind(pathname, today);

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Journal</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {ITEMS.map(({ alias, kind: itemKind, label, icon: Icon }) => (
            <SidebarMenuItem key={alias}>
              <SidebarMenuButton asChild isActive={kind === itemKind}>
                <Link
                  href={`/journal/${alias}`}
                  onClick={() => setOpenMobile(false)}
                >
                  <Icon />
                  <span>{label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          {PAGES.map(({ href, label, icon: Icon }) => (
            <SidebarMenuItem key={href}>
              <SidebarMenuButton asChild isActive={pathname === href}>
                <Link href={href} onClick={() => setOpenMobile(false)}>
                  <Icon />
                  <span>{label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
