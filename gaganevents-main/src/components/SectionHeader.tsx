import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  align?: "left" | "center";
  tone?: "light" | "dark";
  className?: string;
}

export default function SectionHeader({ id, eyebrow, title, description, action, align = "left", tone = "light", className }: Props) {
  return (
    <div
      className={cn(
        "mb-10 flex flex-col gap-4",
        align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cn(align === "center" && "max-w-2xl")}>
        {eyebrow && <p className={cn("eyebrow mb-3", tone === "dark" ? "text-gold-light" : "text-gold-deep")}>{eyebrow}</p>}
        <h2
          id={id}
          className={cn(
            "font-display text-3xl font-bold leading-tight md:text-4xl",
            tone === "dark" ? "text-cream" : "text-foreground",
          )}
        >
          {title}
        </h2>
        {description && (
          <p className={cn("mt-3 max-w-2xl text-base leading-relaxed", tone === "dark" ? "text-cream/75" : "text-muted-foreground")}>
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
