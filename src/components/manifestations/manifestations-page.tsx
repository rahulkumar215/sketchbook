"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useToday } from "@/components/journal/use-today";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toErrorMessage } from "@/lib/client-api";
import {
  groupFor,
  GROUPS,
  type ManifestationStatus,
} from "@/lib/manifestations/horizon";
import { manifestationsQuery } from "@/lib/queries";
import type { Manifestation } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AchieveDialog } from "./achieve-dialog";
import { ManifestationCard } from "./manifestation-card";
import { ManifestationDialog } from "./manifestation-dialog";

const VIEWS: { key: ManifestationStatus; label: string }[] = [
  { key: "active", label: "Board" },
  { key: "achieved", label: "Came true" },
  { key: "released", label: "Let go" },
];

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "shrink-0 border px-2.5 py-1 text-sm whitespace-nowrap transition-colors hover:bg-accent",
        active &&
          "border-primary bg-primary text-primary-foreground hover:bg-primary",
      )}
    >
      {children}
    </button>
  );
}

const GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4";

/** The manifestation board: active ones by how near their date is. */
export function ManifestationsPage() {
  const today = useToday();
  const list = useQuery(manifestationsQuery());
  const [view, setView] = useState<ManifestationStatus>("active");
  // m null: adding a new one. afterEdit: reopen a card's image viewer.
  const [editing, setEditing] = useState<{
    m: Manifestation | null;
    afterEdit?: () => void;
  } | null>(null);
  const [achieving, setAchieving] = useState<Manifestation | null>(null);

  const all = list.data ?? [];
  const count = (status: ManifestationStatus) =>
    all.filter((m) => m.status === status).length;
  const shown = all.filter((m) => m.status === view);

  const card = (m: Manifestation) =>
    today ? (
      <ManifestationCard
        key={m.id}
        m={m}
        today={today}
        onEdit={(afterEdit) => setEditing({ m, afterEdit })}
        onAchieve={() => setAchieving(m)}
      />
    ) : null;

  let body: React.ReactNode;
  if (list.error) {
    body = (
      <p className="text-sm text-destructive">{toErrorMessage(list.error)}</p>
    );
  } else if (!list.data || !today) {
    body = (
      <div className={GRID}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4]" />
        ))}
      </div>
    );
  } else if (!shown.length) {
    body = (
      <p className="text-sm text-muted-foreground">
        {view === "active"
          ? "Nothing on the board yet. Add something you want to bring into your life: a picture or two, a line that says it's already true, and when."
          : view === "achieved"
            ? "Nothing here yet. When something on the board comes true, mark it and it collects here."
            : "Nothing let go. Things you stop wanting can move here instead of being deleted."}
      </p>
    );
  } else if (view === "active") {
    body = GROUPS.map((group) => {
      const items = shown.filter(
        (m) => groupFor(m.targetDate, today) === group.key,
      );
      if (!items.length) return null;
      return (
        <section
          key={group.key}
          aria-label={group.label}
          className="flex flex-col gap-2"
        >
          <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {group.label} · {items.length}
          </h2>
          {group.key === "passed" ? (
            <p className="-mt-1 text-xs text-muted-foreground">
              Did it come true? If not yet, give it a new date or let it go.
            </p>
          ) : null}
          <div className={GRID}>{items.map(card)}</div>
        </section>
      );
    });
  } else {
    // Newest first: the latest thing that came true leads.
    const sorted = [...shown].sort((a, b) =>
      (b.achievedAt ?? b.createdAt).localeCompare(a.achievedAt ?? a.createdAt),
    );
    body = <div className={GRID}>{sorted.map(card)}</div>;
  }

  return (
    <>
      <PageHeader
        title="Manifestations"
        description="What you're bringing into your life"
        actions={
          <Button
            size="sm"
            onClick={() => setEditing({ m: null })}
            disabled={!today}
          >
            <Plus /> New
          </Button>
        }
      />
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 md:px-6">
        <div
          className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 md:mx-0 md:px-0"
          aria-label="Show"
        >
          {VIEWS.map((v) => (
            <Chip
              key={v.key}
              active={view === v.key}
              onClick={() => setView(v.key)}
            >
              {v.label} {list.data ? count(v.key) : ""}
            </Chip>
          ))}
        </div>
        {body}
      </main>
      {editing && today ? (
        <ManifestationDialog
          key={editing.m?.id ?? "new"}
          existing={editing.m}
          today={today}
          onClose={() => setEditing(null)}
          afterEdit={editing.afterEdit}
        />
      ) : null}
      {achieving && today ? (
        <AchieveDialog
          key={achieving.id}
          m={achieving}
          today={today}
          onClose={() => setAchieving(null)}
        />
      ) : null}
    </>
  );
}
