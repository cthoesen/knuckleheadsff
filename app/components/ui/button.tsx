import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// shadcn/ui button, set in the Game Program system: square corners, 2px
// borders, no shadow. The focus ring comes from game-program.css.
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 border-2 text-[0.9375rem] font-bold whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground hover:border-primary-hover hover:bg-primary-hover",
        destructive:
          "border-destructive-text bg-transparent text-destructive-text hover:border-destructive hover:bg-destructive hover:text-destructive-foreground",
        outline:
          "border-input bg-transparent text-foreground hover:bg-surface-raised",
        ghost:
          "border-transparent bg-transparent text-foreground hover:bg-surface-raised",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-10 px-3.5",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
