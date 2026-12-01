import * as React from "react";
import { cn } from "@/utils/cn";

const base = "w-full rounded-lg border border-gray-300 bg-white px-3 min-h-[44px] text-sm text-charcoal placeholder:text-gray-400 focus:border-forest focus:ring-1 focus:ring-forest disabled:bg-gray-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...p }, ref) => <input ref={ref} className={cn(base, className)} {...p} />);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...p }, ref) => <textarea ref={ref} className={cn(base, "py-2 min-h-[88px]", className)} {...p} />);
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...p }, ref) => <select ref={ref} className={cn(base, "pr-8", className)} {...p}>{children}</select>);
Select.displayName = "Select";

/** Label + control + inline error, wired for accessibility. */
export function Field({ label, error, hint, children, htmlFor, className }: {
  label: string; error?: string; hint?: string; children: React.ReactNode; htmlFor?: string; className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-charcoal">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-gray-500">{hint}</p>}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
