"use client";

import { useState } from "react";
import { HexColorPicker } from "react-colorful";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const PRESET_COLORS = [
  "#2563eb", // Startify Blue
  "#0ea5e9", // Sky
  "#06b6d4", // Cyan
  "#10b981", // Emerald
  "#8b5cf6", // Violet
  "#db2777", // Salon Rose
  "#ea580c", // Warm Orange
  "#0f172a", // Slate
];

export function ColorPickerField({
  value,
  onChange,
}: {
  value: string;
  onChange: (hex: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          type="button"
          className="flex h-9 items-center gap-2 rounded-lg border border-input bg-background px-2.5 text-xs font-medium shadow-2xs hover:bg-muted/50"
        >
          <span
            className="h-5 w-5 rounded-md border border-black/15 shadow-inner"
            style={{ backgroundColor: value }}
          />
          <span className="font-mono uppercase">{value}</span>
        </PopoverTrigger>
        <PopoverContent className="w-auto space-y-3 p-3" align="start">
          <HexColorPicker color={value} onChange={onChange} />
          <div className="flex flex-wrap gap-1.5">
            {PRESET_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select color ${hex}`}
                onClick={() => onChange(hex)}
                className="h-6 w-6 rounded-md border border-black/15 transition hover:scale-110"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <Input
            value={value}
            onChange={(e) => {
              const v = e.target.value;
              if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onChange(v);
            }}
            className="h-8 font-mono text-xs uppercase"
            placeholder="#2563EB"
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
