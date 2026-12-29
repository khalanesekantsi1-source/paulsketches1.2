"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type Option = { value: string; label: string };

type ChoiceProps = {
  options: readonly (string | Option)[];
  id?: string;
  /** Sends the choice with the form it is in. */
  name?: string;
  /** `null` while nothing has been chosen. */
  value?: string | null;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  size?: "sm" | "default";
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

/** The one dropdown used across the site for picking from a list. */
export function Choice({ options, id, name, value, defaultValue, onChange, placeholder, size, disabled, className, "aria-label": label }: ChoiceProps) {
  const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
  return (
    <Select
      items={items}
      name={name}
      value={value}
      defaultValue={defaultValue}
      disabled={disabled}
      onValueChange={(next) => onChange?.(next ?? "")}
    >
      <SelectTrigger id={id} size={size} aria-label={label} className={cn("text-base md:text-sm", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} className="p-1">
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value} className="min-h-10 text-base md:min-h-8 md:text-sm">{item.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
