import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

type BezelProps<T extends ElementType> = {
  as?: T;
  children: ReactNode;
  /** Classes for the inner core (padding, layout). */
  coreClassName?: string;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "children">;

/**
 * Double bezel card: a translucent outer shell with 6px padding around a dark
 * gradient core with a 1px top highlight. Depth comes from hairlines, never
 * drop shadows.
 */
export function Bezel<T extends ElementType = "div">({
  as,
  children,
  className,
  coreClassName,
  ...rest
}: BezelProps<T>) {
  const Tag = (as ?? "div") as ElementType;
  return (
    <Tag
      className={cn("rounded-bezel border border-hairline bg-shell p-1.5", className)}
      {...rest}
    >
      <div
        className={cn(
          "h-full rounded-core bg-linear-to-b from-core to-core-deep p-4 shadow-[var(--ap-highlight)] sm:p-6",
          coreClassName,
        )}
      >
        {children}
      </div>
    </Tag>
  );
}
