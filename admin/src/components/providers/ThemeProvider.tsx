"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type AdminTheme = "light" | "dark";

interface ThemeContextValue {
  theme: AdminTheme;
  toggleTheme: () => void;
  setTheme: (next: AdminTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  toggleTheme: () => undefined,
  setTheme: () => undefined,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AdminTheme>("light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("yb-admin-theme");
      const initial: AdminTheme =
        saved === "dark" ||
        (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches)
          ? "dark"
          : "light";
      setThemeState(initial);
      document.documentElement.classList.toggle("dark", initial === "dark");
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setTheme = (next: AdminTheme) => {
    setThemeState(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem("yb-admin-theme", next);
    } catch {
      // Ignore storage errors
    }
  };

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAdminTheme() {
  return useContext(ThemeContext);
}
