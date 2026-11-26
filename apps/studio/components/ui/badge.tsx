import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// Design system (DESIGN_SYSTEM §4.1, restyle). Status badges are text on a soft tone, never colour alone. `label` badges
// are the small uppercase group labels ("NEEDS YOU"); `sample` marks every sample surface; `count` is the black count chip.
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border border-transparent px-2.5 py-0.5 text-caption whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-2 focus-visible:ring-ring [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-[#2e2e2e]",
        secondary: "bg-muted text-foreground",
        destructive: "bg-destructive text-white",
        outline: "border-border bg-surface text-foreground",
        ghost: "[a&]:hover:bg-muted",
        link: "text-foreground underline-offset-4 [a&]:hover:underline",
        // Status tones
        "needs-you": "bg-pink-soft text-pink-ink",
        held: "bg-orange-soft text-orange-ink",
        done: "bg-grey-soft text-grey-ink",
        "in-progress": "bg-mint-soft text-mint-ink",
        live: "bg-mint-soft text-mint-ink",
        draft: "bg-grey-soft text-grey-ink",
        paused: "bg-orange-soft text-orange-ink",
        sample: "border-dashed border-foreground/30 bg-surface text-muted-foreground",
        count: "min-w-5 rounded-full bg-primary px-1.5 text-caption font-semibold tabular-nums text-primary-foreground",
      },
      shape: {
        default: "",
        // Uppercase group label, e.g. NEEDS YOU · HELD · DONE
        label: "rounded-md px-2 text-caption tracking-wide uppercase",
      },
    },
    defaultVariants: {
      variant: "default",
      shape: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  shape = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant, shape }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
