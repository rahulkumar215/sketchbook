"use client";

import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { useToday } from "@/components/journal/use-today";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMinutes, summarizeTime } from "@/lib/planner/time";
import { plannerDayQuery, timeEntriesQuery } from "@/lib/queries";
import { DayPlanner } from "./day-planner";
import { RateDay } from "./rate-day";
import { TimeTracker } from "./time-tracker";

const TABS = ["plan", "time"] as const;
type Tab = (typeof TABS)[number];

/* The last tab used, remembered on this device only. */
const STORAGE_KEY = "sketchbook:day-tab";
const CHANGE_EVENT = "sketchbook:day-tab";

function readTab(): Tab {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return TABS.find((t) => t === saved) ?? "plan";
  } catch {
    return "plan";
  }
}

function saveTab(tab: Tab) {
  try {
    localStorage.setItem(STORAGE_KEY, tab);
  } catch {
    // Storage blocked: the tab still switches, it just isn't remembered.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
      {children}
    </span>
  );
}

/** The day page's left column: plan and rate the day, or track time. */
export function DayTools({ date }: { date: string }) {
  const today = useToday();
  const tab = useSyncExternalStore(subscribe, readTab, () => "plan" as Tab);
  const day = useQuery(plannerDayQuery(date, date === today));
  const time = useQuery(timeEntriesQuery(date));

  const tasks = day.data?.tasks.filter((t) => t.status !== "skipped") ?? [];
  const done = tasks.filter((t) => t.status === "done").length;
  const logged = time.data ? summarizeTime(time.data).minutes : 0;

  return (
    <Tabs value={tab} onValueChange={(v) => saveTab(v as Tab)}>
      <TabsList aria-label="Day tools">
        <TabsTrigger value="plan">
          Plan
          {tasks.length ? (
            <Badge>
              {done}/{tasks.length}
            </Badge>
          ) : null}
        </TabsTrigger>
        <TabsTrigger value="time">
          Time
          {logged ? <Badge>{formatMinutes(logged)}</Badge> : null}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="plan" className="flex flex-col gap-6">
        <DayPlanner key={date} date={date} />
        <RateDay date={date} />
      </TabsContent>
      <TabsContent value="time">
        <TimeTracker key={date} date={date} />
      </TabsContent>
    </Tabs>
  );
}
