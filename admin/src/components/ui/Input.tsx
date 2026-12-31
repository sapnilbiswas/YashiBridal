import React from "react";
import { cn } from "./cn";

const BASE_FIELD =
  "w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1218] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors duration-150 focus:outline-none focus:border-[#A67C52] dark:focus:border-[#C8A074] disabled:opacity-50";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(BASE_FIELD, "h-9 px-3 text-sm", className)}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(BASE_FIELD, "px-3 py-2 text-sm leading-relaxed", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(BASE_FIELD, "h-9 px-3 text-sm", className)}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
