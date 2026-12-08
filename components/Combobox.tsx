"use client";

import { useId, useMemo, useState } from "react";
import { Plus } from "lucide-react";

export type ComboOption = { value: string; hint?: string };

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: ComboOption[];
  placeholder?: string;
  required?: boolean;
  createLabel?: string;
  label: string;
};

/** Text input with a styled suggestion list. Free text is allowed: typing a new value creates it. */
export function Combobox({ value, onChange, options, placeholder, required, createLabel = "Добавить", label }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const q = value.trim().toLowerCase();
  const matches = useMemo(
    () => options.filter((o) => !q || o.value.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q)).slice(0, 8),
    [options, q],
  );
  const exact = options.some((o) => o.value.toLowerCase() === q);
  const items: (ComboOption & { create?: boolean })[] = [...matches, ...(q && !exact ? [{ value: value.trim(), create: true }] : [])];
  const show = open && items.length > 0 && !(items.length === 1 && exact);

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <label className="admin-combo">
      <span className="admin-field-label">{label}</span>
      <input
        value={value}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-controls={`${id}-list`}
        aria-activedescendant={show ? `${id}-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!show) { if (e.key === "ArrowDown") setOpen(true); return; }
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % items.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i - 1 + items.length) % items.length); }
          else if (e.key === "Enter") { e.preventDefault(); choose(items[active].value); }
          else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
        }}
      />
      {show && (
        <ul className="admin-combo-list" id={`${id}-list`} role="listbox">
          {items.map((o, i) => (
            <li
              key={(o.create ? "+" : "") + o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              className={o.create ? "create" : ""}
              onMouseDown={(e) => { e.preventDefault(); choose(o.value); }}
              onMouseEnter={() => setActive(i)}
            >
              {o.create ? (
                <><Plus size={14} aria-hidden /> {createLabel} «{o.value}»</>
              ) : (
                <><span>{o.value}</span>{o.hint && <span className="hint">{o.hint}</span>}</>
              )}
            </li>
          ))}
        </ul>
      )}
    </label>
  );
}
