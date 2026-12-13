"use client";

import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface SortableLinkItem {
  id: string;
  label: string;
  href: string;
}

function SortableLinkRow({
  item,
  slugPlaceholder,
  onUpdate,
  onDelete,
}: {
  item: SortableLinkItem;
  slugPlaceholder: string;
  onUpdate: (patch: Partial<SortableLinkItem>) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`grid grid-cols-[auto_1fr_1.15fr_auto] items-center gap-1.5 rounded-xl border bg-background/80 p-1.5 transition ${
        isDragging ? "z-30 border-primary shadow-md opacity-90" : "border-border/70"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        title="Drag to reorder link"
        aria-label="Drag to reorder link"
        className="flex h-7 w-6 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <Input
        value={item.label}
        placeholder="Label"
        className="h-8 text-xs"
        onChange={(e) => onUpdate({ label: e.target.value })}
      />
      <Input
        value={item.href}
        placeholder={slugPlaceholder}
        className="h-8 font-mono text-[11px]"
        onChange={(e) => onUpdate({ href: e.target.value })}
      />
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        title="Remove link"
        onClick={onDelete}
      >
        <Trash2 className="h-3.5 w-3.5 text-destructive" />
      </Button>
    </div>
  );
}

/**
 * Isolated @dnd-kit/sortable link list for Navbar and Footer customizer panels.
 */
export function SortableLinkList({
  items,
  slug,
  onChange,
}: {
  items: SortableLinkItem[];
  slug: string;
  onChange: (next: SortableLinkItem[]) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    onChange(arrayMove(items, oldIndex, newIndex));
  }

  return (
    <div onPointerDown={(e) => e.stopPropagation()} className="space-y-1.5">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          {items.map((item, idx) => (
            <SortableLinkRow
              key={item.id}
              item={item}
              slugPlaceholder={`/site/${slug}/#contact`}
              onUpdate={(patch) =>
                onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
              }
              onDelete={() => onChange(items.filter((_, i) => i !== idx))}
            />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}
