import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline",
        "dashboard-primary":
          "rounded-control modern:rounded-control bg-primary text-primary-foreground font-black shadow-sm hover:bg-primary/90 active:scale-95 modern:font-bold",
        "dashboard-secondary":
          "rounded-control modern:rounded-control bg-secondary text-secondary-foreground border legacy:border-2 border-borderSubtle font-black hover:bg-secondary/80 active:scale-95 modern:bg-surface-elevated modern:font-bold",
        "dashboard-soft":
          "rounded-control modern:rounded-control bg-primary/15 text-primary border legacy:border-2 border-primary/35 font-black hover:bg-primary hover:text-primary-foreground active:scale-95 modern:font-bold",
        "dashboard-warning":
          "rounded-control modern:rounded-control bg-warning/15 text-warning border legacy:border-2 border-warning/30 font-black hover:bg-warning hover:text-warning-foreground active:scale-95 modern:font-bold",
        "dashboard-success":
          "rounded-control modern:rounded-control bg-success/15 text-success border legacy:border-2 border-success/30 font-black hover:bg-success hover:text-success-foreground active:scale-95 modern:font-bold",
        "dashboard-success-solid":
          "rounded-control modern:rounded-control bg-success text-success-foreground font-black hover:bg-success/90 active:scale-95 modern:font-bold",
        "dashboard-destructive":
          "rounded-control modern:rounded-control bg-destructive/12 dark:bg-destructive/22 text-[hsl(var(--destructive-text))] border legacy:border-2 border-destructive/40 dark:border-destructive/60 font-black hover:bg-destructive hover:text-destructive-foreground active:scale-95 modern:font-bold",
        "dashboard-destructive-solid":
          "rounded-control modern:rounded-control bg-destructive text-destructive-foreground font-black hover:bg-destructive/90 active:scale-95 modern:font-bold",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
        dashboard:
          "h-14 px-6 gap-2.5 text-base modern:h-11 modern:px-5 modern:gap-2 modern:text-base",
        "dashboard-sm":
          "h-11 px-4 gap-1.5 text-sm modern:h-9 modern:px-4 modern:text-sm",
        "dashboard-xs":
          "h-10 px-3.5 gap-1.5 text-sm modern:h-8 modern:px-3.5 modern:text-sm",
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
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
