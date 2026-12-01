"use client";

import { ChevronLeft, ChevronRight, ChevronsRight } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  isAlias,
  keyFor,
  parentKeys,
  parsePeriod,
  periodSubtitle,
  periodTitle,
  resolveAlias,
  shiftPeriod,
  shortLabel,
  type Period,
} from "@/lib/journal/period";
import { MonthOverview, WeekOverview } from "./journal-overview";
import { useToday } from "./use-today";

/** BlockNote needs `window`, so the editor only ever loads in the browser. */
const JournalEditor = dynamic(() => import("./journal-editor"), {
  ssr: false,
  loading: () => <Loading />,
});

function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex justify-center py-16 text-muted-foreground"
    >
      <Spinner className="size-5" />
    </div>
  );
}

const href = (key: string) => `/journal/${key}`;

const CURRENT_LABEL = { day: "Today", week: "This week", month: "This month" };

function PeriodNav({ period }: { period: Period }) {
  const today = useToday();
  const current = today ? keyFor(period.kind, today) : null;
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon-sm" asChild>
        <Link href={href(shiftPeriod(period, -1))} aria-label="Previous">
          <ChevronLeft />
        </Link>
      </Button>
      {current && current !== period.key ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={href(current)}>{CURRENT_LABEL[period.kind]}</Link>
        </Button>
      ) : null}
      <Button variant="ghost" size="icon-sm" asChild>
        <Link href={href(shiftPeriod(period, 1))} aria-label="Next">
          <ChevronRight />
        </Link>
      </Button>
    </div>
  );
}

/** "December 2026" for months, "Week 49" for weeks. */
function crumbLabel(key: string): string {
  const period = parsePeriod(key);
  return period?.kind === "month" ? periodTitle(period) : shortLabel(key);
}

/** Month › Week › Day, so you can zoom out from any page. */
function Breadcrumb({ period }: { period: Period }) {
  const { month, week } = parentKeys(period);
  const crumbs = [month, week].filter((k): k is string => Boolean(k));
  if (!crumbs.length) return null;
  return (
    <nav aria-label="Zoom out" className="flex items-center gap-1 text-sm">
      {crumbs.map((key) => (
        <span key={key} className="flex items-center gap-1">
          <Link
            href={href(key)}
            className="text-muted-foreground hover:text-foreground hover:underline"
          >
            {crumbLabel(key)}
          </Link>
          <ChevronsRight className="size-3.5 text-muted-foreground" />
        </span>
      ))}
      <span className="font-medium">{shortLabel(period.key)}</span>
    </nav>
  );
}

/** "today", "this-week" and "this-month" use the device's date. */
function AliasRedirect({
  alias,
}: {
  alias: Parameters<typeof resolveAlias>[0];
}) {
  const router = useRouter();
  useEffect(() => {
    router.replace(href(resolveAlias(alias)));
  }, [alias, router]);
  return <Loading />;
}

export function JournalPage({ periodKey }: { periodKey: string }) {
  if (isAlias(periodKey)) return <AliasRedirect alias={periodKey} />;
  const period = parsePeriod(periodKey);
  if (!period) return null; // the server already 404s invalid keys

  return (
    <>
      <PageHeader
        title={periodTitle(period)}
        description={periodSubtitle(period)}
        actions={<PeriodNav period={period} />}
      />
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-3 py-4 md:px-6">
        <Breadcrumb period={period} />
        <JournalEditor
          key={period.key}
          periodKey={period.key}
          compact={period.kind !== "day"}
        />
        {period.kind === "week" ? <WeekOverview period={period} /> : null}
        {period.kind === "month" ? <MonthOverview period={period} /> : null}
      </main>
    </>
  );
}
