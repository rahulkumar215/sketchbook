"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  ListChecks,
  Search,
  Sparkles,
  Timer,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import { SEARCH_KINDS, type SearchHit, type SearchKind } from "@/lib/types";

const GROUPS: Record<SearchKind, { label: string; icon: LucideIcon }> = {
  journal: { label: "Journal", icon: BookOpen },
  task: { label: "Tasks", icon: ListChecks },
  reflection: { label: "Reflections", icon: Sparkles },
  time: { label: "Time", icon: Timer },
  expense: { label: "Spending", icon: Wallet },
};

const MIN_LENGTH = 2;

/** Search everything: journal pages, tasks, reflections, time, spending. */
function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());
  const ready = q.length >= MIN_LENGTH;
  const results = useQuery({
    queryKey: ["search", q],
    queryFn: () =>
      apiFetch<SearchHit[]>(`/api/search?q=${encodeURIComponent(q)}`),
    enabled: open && ready,
    staleTime: 10_000,
  });

  const hits = results.data ?? [];
  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Search journal pages, tasks, reflections, time and spending"
      className="sm:max-w-xl"
    >
      <Command shouldFilter={false}>
        <CommandInput
          value={text}
          onValueChange={setText}
          placeholder="Search everything…"
        />
        <CommandList className="max-h-[min(60vh,28rem)]">
          {!ready ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Type at least {MIN_LENGTH} letters.
            </p>
          ) : results.isPending ? (
            <div className="flex justify-center py-6 text-muted-foreground">
              <Spinner className="size-4" />
            </div>
          ) : results.error ? (
            <p className="px-3 py-6 text-center text-sm text-destructive">
              {toErrorMessage(results.error)}
            </p>
          ) : (
            <CommandEmpty>Nothing matches “{q}”.</CommandEmpty>
          )}
          {SEARCH_KINDS.map((kind) => {
            const group = hits.filter((h) => h.kind === kind);
            if (!group.length) return null;
            const { label, icon: Icon } = GROUPS[kind];
            return (
              <CommandGroup key={kind} heading={label}>
                {group.map((hit) => (
                  <CommandItem
                    key={`${kind}-${hit.id}`}
                    value={`${kind}-${hit.id}`}
                    onSelect={() => go(hit.href)}
                    className="items-start"
                  >
                    <Icon className="mt-0.5" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{hit.title}</span>
                      {hit.snippet ? (
                        <span className="line-clamp-2 text-xs text-muted-foreground">
                          {hit.snippet}
                        </span>
                      ) : null}
                    </span>
                    {hit.when ? (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {hit.when}
                      </span>
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            );
          })}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

const OPEN_EVENT = "sketchbook:open-search";

/**
 * Ctrl+K (⌘K on a Mac) and the sidebar's Search button open this. Mounted in
 * the app layout, not the sidebar: on phones the sidebar is a closed drawer
 * whose contents aren't rendered.
 */
export function SearchPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  // Remounted on each open so the box starts empty.
  return open ? <SearchDialog open onOpenChange={setOpen} /> : null;
}

/** The sidebar's Search button. */
export function NavSearch() {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          onClick={() => {
            setOpenMobile(false);
            window.dispatchEvent(new Event(OPEN_EVENT));
          }}
          tooltip="Search (Ctrl+K)"
        >
          <Search />
          <span>Search</span>
          <kbd className="ml-auto text-[10px] text-muted-foreground group-data-[collapsible=icon]:hidden">
            Ctrl K
          </kbd>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
