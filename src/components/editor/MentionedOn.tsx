"use client";

import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { boardMentionsQuery } from "@/lib/queries";

/** Journal pages that link this board; hidden until there is one. */
export function MentionedOn({ drawingId }: { drawingId: string }) {
  const { data } = useQuery(boardMentionsQuery(drawingId));
  if (!data?.length) return null;
  const count = data.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <BookOpen data-icon="inline-start" />
          <span className="hidden sm:inline">Mentioned on</span> {count}
          <span className="sr-only">
            {count === 1 ? " journal page" : " journal pages"}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-1">
        <p className="px-2 py-1.5 text-xs text-muted-foreground">
          Linked from{" "}
          {count === 1 ? "1 journal page" : `${count} journal pages`}
        </p>
        <ul className="flex flex-col">
          {data.map((m) => (
            <li key={m.key}>
              <Link
                href={`/journal/${m.key}`}
                className="block truncate rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
              >
                {m.title}
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
