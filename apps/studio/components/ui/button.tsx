import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// Design system (DESIGN_SYSTEM §4.1): every button is a pill. `gradient` is only for "AI" actions (Ask an assistant);
// `outline-gradient` is the white pill with a mint→purple outline next to it; `soft` is the lavender pill ("+ Create").
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-[0.9375rem] font-medium whitespace-nowrap transition-[color,background-color,box-shadow,transform] duration-150 ease-out-soft outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-strong",
        gradient:
          "bg-brand-gradient text-white shadow-pill hover:brightness-105 hover:shadow-[0_8px_20px_-6px_rgb(120_97_220/0.55)]",
        "outline-gradient": "border-gradient-outline text-foreground hover:bg-lavender-softer",
        soft: "bg-lavender-soft text-primary-strong hover:bg-[#e8e3fb]",
        destructive: "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive",
        outline: "border border-border bg-surface text-foreground hover:bg-lavender-softer",
        secondary: "bg-secondary text-secondary-foreground hover:bg-[#e8e3fb]",
        ghost: "text-foreground hover:bg-lavender-softer",
        link: "rounded-md text-primary-strong underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 has-[>svg]:px-4",
        xs: "h-7 gap-1 px-2.5 text-xs has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3.5 text-[0.8125rem] has-[>svg]:px-3",
        lg: "h-12 px-6 text-base has-[>svg]:px-5",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
