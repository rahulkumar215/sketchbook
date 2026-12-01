"use client";

import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { randomReflectionQuery, reflectionTagsQuery } from "@/lib/queries";
import { tagLabel } from "./reflection-dialog";

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));

/** On Today: one good thing or gratitude from before, picked at random. */
export function PastGoodThing({ today }: { today: string }) {
  const pick = useQuery(randomReflectionQuery(today));
  const tags = useQuery(reflectionTagsQuery);
  const [hidden, setHidden] = useState(false);
  const r = pick.data;
  if (!r || hidden) return null;
  const tag = tags.data?.find((t) => t.id === r.tagId);

  return (
    <aside
      aria-label="A good thing from before"
      className="flex items-start gap-2 border border-dashed p-3"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[11px] text-muted-foreground">
          Remember this? {tag ? `${tagLabel(tag)}, ` : ""}
          <Link
            href={`/journal/${r.date}`}
            className="hover:text-foreground hover:underline"
          >
            {dateLabel(r.date)}
          </Link>
        </span>
        <span className="text-sm">{r.title}</span>
        {r.why ? (
          <span className="text-xs text-muted-foreground">
            Why it happened: {r.why}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => setHidden(true)}
        aria-label="Hide for now"
        className="text-muted-foreground hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </aside>
  );
}
