import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import * as React from "react";
import { cn } from "@/utils/cn";

const variants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-60 disabled:pointer-events-none min-h-[44px] px-4",
  {
    variants: {
      variant: {
        primary: "bg-forest text-white hover:bg-forest-700",
        gold: "bg-gold text-charcoal hover:bg-gold-600 hover:text-white",
        outline: "border border-gray-300 bg-white text-charcoal hover:bg-gray-50",
        ghost: "text-charcoal hover:bg-gray-100",
        danger: "bg-red-600 text-white hover:bg-red-700",
      },
      size: { md: "", sm: "min-h-[36px] px-3 text-xs" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof variants> {
  asChild?: boolean; loading?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, children, disabled, ...p }, ref) => {
    const C = asChild ? Slot : "button";
    return (
      <C ref={ref} className={cn(variants({ variant, size }), className)} disabled={disabled || loading} {...p}>
        {asChild ? children : <>{loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{children}</>}
      </C>
    );
  },
);
Button.displayName = "Button";
