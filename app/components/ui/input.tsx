import * as React from "react"
import { cn } from "cn"

// shadcn/ui input in the Game Program system. 16px text stops iOS zooming in.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 border-2 border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive-text",
        className
      )}
      {...props}
    />
  )
}

export { Input }
