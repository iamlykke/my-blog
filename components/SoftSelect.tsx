"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

interface Props {
  label: string;
  placeholder: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  searchable?: boolean;
}

export function SoftSelect({ label, placeholder, options, value, onChange, searchable }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const id = useId();

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;
    return q ? filtered : ["", ...filtered];
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      search.current?.focus();
      list.current?.querySelector<HTMLElement>("[aria-selected=true]")?.scrollIntoView({ block: "center" });
    });
  }, [open]);

  const openMenu = () => {
    setQuery("");
    setCursor(Math.max(0, options.indexOf(value) + 1));
    setOpen(true);
  };

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(items.length - 1, c + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (items[cursor] !== undefined) pick(items[cursor]); }
    else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
  };

  return (
    <div className={`soft-select ${open ? "open" : ""} ${value ? "has-value" : ""}`} ref={root} onKeyDown={onKey}>
      <button
        type="button"
        className="soft-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${value || placeholder}`}
        onClick={() => (open ? setOpen(false) : openMenu())}
      >
        <span className="soft-select-value">{value || placeholder}</span>
        <ChevronDown size={16} className="soft-select-chev" aria-hidden />
      </button>
      {value && (
        <button type="button" className="soft-select-clear" aria-label={`Clear ${label}`} onClick={() => onChange("")}>
          <X size={14} />
        </button>
      )}

      <div className="soft-select-panel" hidden={!open}>
        {searchable && (
          <label className="soft-select-search">
            <Search size={15} aria-hidden />
            <input
              ref={search}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
              placeholder={`Find ${label.toLowerCase()}`}
              aria-label={`Find ${label.toLowerCase()}`}
            />
          </label>
        )}
        <ul className="soft-select-list" role="listbox" id={id} ref={list} aria-label={label}>
          {items.map((o, i) => (
            <li
              key={o || "__all"}
              role="option"
              data-i={i}
              aria-selected={o === value}
              className={i === cursor ? "cursor" : ""}
              onPointerMove={() => setCursor(i)}
              onClick={() => pick(o)}
            >
              <span>{o || placeholder}</span>
              {o === value && <Check size={16} aria-hidden />}
            </li>
          ))}
          {!items.length && <li className="soft-select-empty">Nothing found</li>}
        </ul>
      </div>
    </div>
  );
}
