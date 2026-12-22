"use client";

import { useEffect, useState } from "react";

type Theme = "dark" | "light";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    setTheme(current);
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ceksaham-theme", next);
    } catch {
      // localStorage bisa diblokir; tema tetap berubah untuk sesi ini.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-md border border-line bg-card px-3 py-1.5 text-xs text-muted transition-colors hover:bg-soft hover:text-fg"
      aria-label={theme === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
    >
      Tema: {theme === "dark" ? "Gelap" : "Terang"}
    </button>
  );
}
