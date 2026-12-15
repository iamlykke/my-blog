"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const NAV = {
  pages: [
    { label: "Concerts", href: "/" },
    { label: "Map", href: "/map" },
    { label: "Stats", href: "/stats" },
  ],
  external: [
    { label: "Vinyl", href: "https://roundnsquare.club/lykke" },
    { label: "Last.fm", href: "https://www.last.fm/user/iamlykke" },
  ],
};

export function SoftHeader({ current }: { current: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const pageLinks = NAV.pages.map((l) => (
    <Link key={l.href} href={l.href} className={l.href === current ? "active" : ""} aria-current={l.href === current ? "page" : undefined} onClick={() => setOpen(false)}>
      {l.label}
    </Link>
  ));
  const extLinks = NAV.external.map((l) => (
    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
      {l.label}
      <ArrowUpRight size={14} className="ext" aria-hidden />
    </a>
  ));

  return (
    <header className={`soft-header ${open ? "menu-open" : ""}`} id="header" ref={ref}>
      <Link href="/" className="soft-logo">
        <span className="soft-dot" />
        <span className="soft-logo-text">Lykke</span>
      </Link>

      <nav className="soft-nav" aria-label="Main">
        {pageLinks}
        <span className="soft-nav-divider" aria-hidden />
        {extLinks}
      </nav>

      <button className="soft-menu-btn" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
        <span>Menu</span>
        <span className="soft-burger" aria-hidden><i /><i /></span>
      </button>

      <nav className="soft-menu" id="mobile-menu" aria-label="Main" hidden={!open}>
        <div className="soft-menu-group">
          <div className="soft-menu-label">Pages</div>
          {pageLinks}
        </div>
        <div className="soft-menu-group">
          <div className="soft-menu-label">Elsewhere</div>
          {extLinks}
        </div>
      </nav>
    </header>
  );
}
