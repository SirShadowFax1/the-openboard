"use client";

import { useId, useState, type ReactNode } from "react";
import { cx } from "@/lib/ui";

type Option<T extends string> = { value: T; label: ReactNode };

type SegmentedControlProps<T extends string> = {
  /** Form field name; the control posts its value like a radio group. */
  name: string;
  options: Option<T>[];
  defaultValue: T;
  onChange?: (value: T) => void;
  label: string;
  className?: string;
  /** Height of each segment. */
  size?: "md" | "lg";
};

/**
 * A radio group drawn as segments with a sliding thumb. Segments are equal widths, so the
 * thumb is positioned with a transform alone, no measuring.
 */
export default function SegmentedControl<T extends string>({
  name,
  options,
  defaultValue,
  onChange,
  label,
  className,
  size = "md",
}: SegmentedControlProps<T>) {
  const [value, setValue] = useState<T>(defaultValue);
  const id = useId();
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx("relative grid rounded-xl border border-line bg-night p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-[9px] border border-line-strong bg-raised shadow-[0_2px_0_0_#050506] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <label
            key={option.value}
            className={cx(
              "relative z-10 flex cursor-pointer flex-col items-center justify-center rounded-[9px] px-2 text-center transition-colors",
              size === "lg" ? "py-3.5" : "py-2",
              checked ? "text-fg" : "text-fg-3 hover:text-fg-2",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-signal",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              onChange={() => {
                setValue(option.value);
                onChange?.(option.value);
              }}
              className="sr-only"
              id={`${id}-${option.value}`}
            />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}
