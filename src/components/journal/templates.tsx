"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LayoutTemplate, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch, toErrorMessage } from "@/lib/client-api";
import type { JournalKind } from "@/lib/journal/period";
import { templatesQuery } from "@/lib/queries";
import type { JournalTemplate } from "@/lib/types";

type Kind = JournalTemplate["kind"];
const ANY = "any";
const KIND_LABEL: Record<JournalKind, string> = {
  day: "Day pages",
  week: "Week pages",
  month: "Month pages",
};

/** Templates offered on a page of this kind. */
export function useTemplatesFor(kind: JournalKind) {
  const { data } = useQuery(templatesQuery);
  return (data ?? []).filter((t) => t.kind === null || t.kind === kind);
}

function useTemplateActions() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: templatesQuery.queryKey });
  async function run(failure: string, request: () => Promise<unknown>) {
    try {
      await request();
      return true;
    } catch (error) {
      toast.error(`${failure}: ${toErrorMessage(error)}`);
      return false;
    } finally {
      void refresh();
    }
  }
  return {
    create: (input: { name: string; kind: Kind; content: unknown[] }) =>
      run("Couldn't save the template", () =>
        apiFetch("/api/templates", { method: "POST", json: input }),
      ),
    update: (id: string, input: { name?: string; kind?: Kind }) =>
      run("Couldn't save the template", () =>
        apiFetch(`/api/templates/${id}`, { method: "PATCH", json: input }),
      ),
    remove: (id: string) =>
      run("Couldn't delete the template", () =>
        apiFetch(`/api/templates/${id}`, { method: "DELETE" }),
      ),
  };
}

function KindSelect({
  value,
  onChange,
  label,
}: {
  value: Kind;
  onChange: (kind: Kind) => void;
  label: string;
}) {
  return (
    <Select
      value={value ?? ANY}
      onValueChange={(v) => onChange(v === ANY ? null : (v as JournalKind))}
    >
      <SelectTrigger className="w-full" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(["day", "week", "month"] as const).map((k) => (
          <SelectItem key={k} value={k}>
            {KIND_LABEL[k]}
          </SelectItem>
        ))}
        <SelectItem value={ANY}>Every page</SelectItem>
      </SelectContent>
    </Select>
  );
}

function SaveTemplateDialog({
  kind,
  getContent,
  onClose,
}: {
  kind: JournalKind;
  getContent: () => unknown[];
  onClose: () => void;
}) {
  const actions = useTemplateActions();
  const [name, setName] = useState("");
  const [forKind, setForKind] = useState<Kind>(kind);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await actions.create({
      name: name.trim(),
      kind: forKind,
      content: getContent(),
    });
    if (ok) {
      toast.success("Template saved");
      onClose();
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={save} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Save as template</DialogTitle>
            <DialogDescription>
              This page&apos;s text, headings and checklists become a starting
              point for new pages. Images aren&apos;t included.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1">
            <Label htmlFor="template-name">Name</Label>
            <Input
              id="template-name"
              value={name}
              maxLength={60}
              placeholder="Morning pages, Weekly review…"
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label>Offer it on</Label>
            <KindSelect
              value={forKind}
              onChange={setForKind}
              label="Offer on"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              Save template
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TemplateRow({ template }: { template: JournalTemplate }) {
  const actions = useTemplateActions();
  const [name, setName] = useState(template.name);
  return (
    <li className="flex flex-col gap-1.5 border-b pb-3 sm:flex-row sm:items-center">
      <Input
        aria-label="Template name"
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (name.trim() && name.trim() !== template.name) {
            void actions.update(template.id, { name: name.trim() });
          }
        }}
        className="min-w-0 flex-1"
      />
      <div className="flex gap-1.5">
        <div className="w-36">
          <KindSelect
            value={template.kind}
            onChange={(kind) => void actions.update(template.id, { kind })}
            label={`${template.name} is offered on`}
          />
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ${template.name}`}
          onClick={() => void actions.remove(template.id)}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

function ManageTemplatesDialog({ onClose }: { onClose: () => void }) {
  const { data } = useQuery(templatesQuery);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Templates</DialogTitle>
          <DialogDescription>
            Rename a template, choose where it&apos;s offered, or delete it. To
            change its contents, save a new one from a page.
          </DialogDescription>
        </DialogHeader>
        {data?.length ? (
          <ul className="flex flex-col gap-3">
            {data.map((t) => (
              <TemplateRow key={`${t.id}-${t.name}-${t.kind}`} template={t} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No templates yet. Write a page you&apos;d like to reuse, then pick
            Save as template.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The editor's Templates menu: use one, save this page, manage them. */
export function TemplatesMenu({
  kind,
  getContent,
  onUse,
}: {
  kind: JournalKind;
  getContent: () => unknown[];
  onUse: (template: JournalTemplate) => void;
}) {
  const templates = useTemplatesFor(kind);
  const [dialog, setDialog] = useState<"save" | "manage" | null>(null);

  return (
    <>
      {/* non-modal: its items open Dialogs (see drawing-card.tsx) */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="xs" className="text-muted-foreground">
            <LayoutTemplate /> Templates
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {templates.length ? (
            <>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Add to this page
              </DropdownMenuLabel>
              {templates.map((t) => (
                <DropdownMenuItem key={t.id} onSelect={() => onUse(t)}>
                  {t.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuItem onSelect={() => setDialog("save")}>
            Save this page as a template…
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("manage")}>
            Manage templates…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "save" ? (
        <SaveTemplateDialog
          kind={kind}
          getContent={getContent}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog === "manage" ? (
        <ManageTemplatesDialog onClose={() => setDialog(null)} />
      ) : null}
    </>
  );
}

/** On an empty page: one tap to start from a template. */
export function TemplateStarter({
  kind,
  onUse,
}: {
  kind: JournalKind;
  onUse: (template: JournalTemplate) => void;
}) {
  const templates = useTemplatesFor(kind);
  if (!templates.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-7 text-xs sm:px-[54px]">
      <span className="text-muted-foreground">Start from</span>
      {templates.map((t) => (
        <Button key={t.id} variant="outline" size="xs" onClick={() => onUse(t)}>
          {t.name}
        </Button>
      ))}
    </div>
  );
}
