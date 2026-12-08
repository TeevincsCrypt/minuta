"use client";
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "./ui";

type Theme = "light" | "dark";

// The theme lives on <html data-theme>, set before paint by the inline script in the root layout.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const getTheme = (): Theme => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");

export function ThemeToggle() {
  const theme = React.useSyncExternalStore<Theme | null>(subscribe, getTheme, () => null);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("minuta-theme", next);
  };
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle dark mode">
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
}
