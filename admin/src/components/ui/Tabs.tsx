"use client";

import React from "react";
import { cn } from "./cn";

export interface TabOption<T extends string> {
  id: T;
  label: string;
  count?: number | string;
  icon?: React.ReactNode;
}

export function Tabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  className,
}: {
  tabs: ReadonlyArray<TabOption<T>>;
  activeTab: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex items-center gap-1 border-b border-slate-200 dark:border-[#232936] overflow-x-auto no-scrollbar",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer",
              active
                ? "border-[#2C1810] dark:border-[#C8A074] text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count !== undefined ? (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
