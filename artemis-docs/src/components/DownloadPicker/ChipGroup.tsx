import React from "react";
import clsx from "clsx";
import styles from "./styles.module.css";

export type ChipOption<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

type ChipGroupProps<T extends string> = {
  label: string;
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  "aria-label"?: string;
};

export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  "aria-label": ariaLabel,
}: ChipGroupProps<T>): React.JSX.Element {
  return (
    <div>
      <span className={styles.fieldLabel}>{label}</span>
      <div
        className={styles.chipRow}
        role="group"
        aria-label={ariaLabel ?? label}
      >
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={clsx(
              styles.chip,
              value === opt.value && styles.chipActive,
            )}
            aria-pressed={value === opt.value}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}