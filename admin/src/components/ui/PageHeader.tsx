import React from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 pb-1">
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#A67C52] dark:text-[#C8A074]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 break-words">
          {title}
        </h1>
        {description ? (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full lg:justify-end">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
