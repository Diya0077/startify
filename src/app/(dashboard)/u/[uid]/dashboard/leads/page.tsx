"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowRightCircle,
  GripVertical,
  Kanban,
  List,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney, majorToMinor } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const STAGES = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"] as const;
type LeadStage = (typeof STAGES)[number];

interface LeadItem {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  source: "WEBSITE" | "MANUAL" | "WHATSAPP" | "REFERRAL" | "IMPORT";
  status: LeadStage;
  followUpDate?: string;
  estimatedValueMinor: number;
  notes?: string;
  convertedCustomerId?: string;
  createdAt: string;
}

function LeadCardBody({
  lead,
  onDelete,
  onStageChange,
  onConvert,
  isOverlay = false,
  dragHandleProps,
}: {
  lead: LeadItem;
  onDelete?: (id: string) => void;
  onStageChange?: (id: string, next: LeadStage) => void;
  onConvert?: (id: string) => void;
  isOverlay?: boolean;
  dragHandleProps?: Record<string, unknown>;
}) {
  return (
    <Card
      className={cn(
        "border-border/70 bg-card shadow-xs transition-shadow",
        isOverlay ? "rotate-1 border-primary shadow-2xl ring-2 ring-primary/25" : "hover:border-primary/40"
      )}
    >
      <CardContent className="space-y-2.5 p-3.5 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-1.5">
            <button
              type="button"
              {...dragHandleProps}
              aria-label="Drag lead"
              className="mt-0.5 cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{lead.name}</p>
              <p className="text-[11px] text-muted-foreground">{lead.source}</p>
            </div>
          </div>
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(lead.id)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {(lead.email || lead.phone) && (
          <p className="truncate text-[11px] text-muted-foreground">{lead.email || lead.phone}</p>
        )}

        {lead.estimatedValueMinor > 0 && (
          <p className="font-semibold text-primary">{formatMoney(lead.estimatedValueMinor)}</p>
        )}

        {lead.notes && (
          <p className="line-clamp-2 text-[11px] text-muted-foreground">{lead.notes}</p>
        )}

        {onStageChange && (
          <div className="flex items-center justify-between gap-1.5 pt-1">
            <Select
              value={lead.status}
              onValueChange={(v) => v && onStageChange(lead.id, v as LeadStage)}
            >
              <SelectTrigger size="sm" className="h-7 text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAGES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {lead.status !== "CONVERTED" && onConvert && (
              <Button
                size="xs"
                variant="outline"
                onClick={() => onConvert(lead.id)}
                title="Convert to Customer"
              >
                <UserPlus className="mr-1 h-3 w-3" /> Convert
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DraggableLeadCard({
  lead,
  onDelete,
  onStageChange,
  onConvert,
}: {
  lead: LeadItem;
  onDelete: (id: string) => void;
  onStageChange: (id: string, next: LeadStage) => void;
  onConvert: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
  });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(isDragging ? "opacity-30" : "opacity-100")}
    >
      <LeadCardBody
        lead={lead}
        onDelete={onDelete}
        onStageChange={onStageChange}
        onConvert={onConvert}
        dragHandleProps={{ ...attributes, ...listeners }}
      />
    </div>
  );
}

function DroppableStageColumn({
  stage,
  leads,
  onDelete,
  onStageChange,
  onConvert,
}: {
  stage: LeadStage;
  leads: LeadItem[];
  onDelete: (id: string) => void;
  onStageChange: (id: string, next: LeadStage) => void;
  onConvert: (id: string) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: stage });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-[360px] min-w-[260px] flex-1 flex-col gap-3 rounded-2xl border p-3 transition-colors",
        isOver
          ? "border-primary bg-primary/10 ring-2 ring-primary/25"
          : "border-border/70 bg-muted/25"
      )}
    >
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-bold uppercase tracking-wider text-foreground">{stage}</span>
        <Badge variant="secondary" className="text-[10px]">
          {leads.length}
        </Badge>
      </div>

      <div className="space-y-2.5">
        {leads.map((lead) => (
          <DraggableLeadCard
            key={lead.id}
            lead={lead}
            onDelete={onDelete}
            onStageChange={onStageChange}
            onConvert={onConvert}
          />
        ))}
      </div>
    </div>
  );
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeLead, setActiveLead] = useState<LeadItem | null>(null);
  const [deleteLeadId, setDeleteLeadId] = useState<string | null>(null);
  const [deletingLead, setDeletingLead] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } })
  );

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    source: "MANUAL" as LeadItem["source"],
    estimatedValueMajor: "0",
    followUpDate: "",
    notes: "",
  });

  const loadLeads = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        limit: "100",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(sourceFilter ? { source: sourceFilter } : {}),
      });
      const data = await apiFetch<{ items: LeadItem[] }>(`/api/leads?${qs.toString()}`);
      setLeads(data.items);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, [search, sourceFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLeads();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLeads]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/leads", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          email: form.email || undefined,
          phone: form.phone || undefined,
          source: form.source,
          estimatedValueMinor: majorToMinor(Number(form.estimatedValueMajor) || 0),
          followUpDate: form.followUpDate ? new Date(form.followUpDate).toISOString() : undefined,
          notes: form.notes || undefined,
        }),
      });
      toast.success("Lead added to pipeline");
      setModalOpen(false);
      setForm({
        name: "",
        email: "",
        phone: "",
        source: "MANUAL",
        estimatedValueMajor: "0",
        followUpDate: "",
        notes: "",
      });
      await loadLeads();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to add lead");
    } finally {
      setSaving(false);
    }
  }

  async function handleStageChange(leadId: string, nextStage: LeadStage) {
    const current = leads.find((l) => l.id === leadId);
    if (!current || current.status === nextStage) return;
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: nextStage } : l)));
    try {
      await apiFetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStage }),
      });
      toast.success(`Moved to ${nextStage}`);
    } catch (err) {
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: current.status } : l)));
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update stage");
    }
  }

  function handleDragStart(event: DragStartEvent) {
    const found = leads.find((l) => l.id === String(event.active.id)) ?? null;
    setActiveLead(found);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveLead(null);
    const { active, over } = event;
    if (!over) return;
    const nextStage = String(over.id) as LeadStage;
    if ((STAGES as readonly string[]).includes(nextStage)) {
      void handleStageChange(String(active.id), nextStage);
    }
  }

  async function handleConvert(leadId: string) {
    try {
      const res = await apiFetch<{ deduplicated: boolean }>(`/api/leads/${leadId}/convert`, {
        method: "POST",
      });
      toast.success(res.deduplicated ? "Linked to existing customer!" : "Converted to new customer!");
      await loadLeads();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Conversion failed");
    }
  }

  function handleDelete(leadId: string) {
    setDeleteLeadId(leadId);
  }

  async function confirmDeleteLead() {
    if (!deleteLeadId) return;
    setDeletingLead(true);
    try {
      await apiFetch(`/api/leads/${deleteLeadId}`, { method: "DELETE" });
      toast.success("Lead deleted");
      setDeleteLeadId(null);
      await loadLeads();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Delete failed");
    } finally {
      setDeletingLead(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leads Pipeline</h1>
          <p className="text-sm text-muted-foreground">
            Drag leads smoothly across stages, schedule follow-ups, and convert to customers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border p-0.5">
            <Button
              size="xs"
              variant={view === "kanban" ? "default" : "ghost"}
              onClick={() => setView("kanban")}
            >
              <Kanban className="mr-1.5 h-3.5 w-3.5" /> Kanban
            </Button>
            <Button
              size="xs"
              variant={view === "list" ? "default" : "ghost"}
              onClick={() => setView("list")}
            >
              <List className="mr-1.5 h-3.5 w-3.5" /> List
            </Button>
          </div>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Add Lead
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search leads..."
            className="pl-9"
          />
        </div>
        <Select
          value={sourceFilter || "ALL"}
          onValueChange={(v) => setSourceFilter(!v || v === "ALL" ? "" : v)}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All Sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Sources</SelectItem>
            <SelectItem value="WEBSITE">Website</SelectItem>
            <SelectItem value="MANUAL">Manual</SelectItem>
            <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
            <SelectItem value="REFERRAL">Referral</SelectItem>
            <SelectItem value="IMPORT">Import</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {STAGES.map((s) => (
            <Skeleton key={s} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : view === "kanban" ? (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto pb-4 xl:grid xl:grid-cols-5 xl:overflow-visible">
            {STAGES.map((stage) => (
              <DroppableStageColumn
                key={stage}
                stage={stage}
                leads={leads.filter((l) => l.status === stage)}
                onDelete={(id) => void handleDelete(id)}
                onStageChange={(id, next) => void handleStageChange(id, next)}
                onConvert={(id) => void handleConvert(id)}
              />
            ))}
          </div>
          <DragOverlay>
            {activeLead ? <LeadCardBody lead={activeLead} isOverlay /> : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <Card className="border-border/70">
          <CardContent className="overflow-x-auto p-4">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4">Lead</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2 pr-4">Stage</th>
                  <th className="py-2 pr-4">Est. Value</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {leads.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium">{l.name}</p>
                      <p className="text-xs text-muted-foreground">{l.email || l.phone}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs">{l.source}</td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline">{l.status}</Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs">{formatMoney(l.estimatedValueMinor)}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {l.status !== "CONVERTED" && (
                          <Button size="xs" variant="outline" onClick={() => void handleConvert(l.id)}>
                            <ArrowRightCircle className="mr-1 h-3 w-3" /> Convert
                          </Button>
                        )}
                        <Button size="icon-xs" variant="ghost" onClick={() => void handleDelete(l.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Lead</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Source</Label>
                <Select
                  value={form.source}
                  onValueChange={(v) => v && setForm({ ...form, source: v as LeadItem["source"] })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MANUAL">Manual</SelectItem>
                    <SelectItem value="WEBSITE">Website</SelectItem>
                    <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                    <SelectItem value="REFERRAL">Referral</SelectItem>
                    <SelectItem value="IMPORT">Import</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Estimated Value</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.estimatedValueMajor}
                  onChange={(e) => setForm({ ...form, estimatedValueMajor: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Follow-up Date</Label>
                <Input
                  type="datetime-local"
                  value={form.followUpDate}
                  onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Lead
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmAlertDialog
        open={Boolean(deleteLeadId)}
        onOpenChange={(open) => {
          if (!open) setDeleteLeadId(null);
        }}
        title="Delete Lead?"
        description="Are you sure you want to delete this lead from your pipeline?"
        confirmLabel="Delete"
        loading={deletingLead}
        onConfirm={confirmDeleteLead}
      />
    </div>
  );
}
