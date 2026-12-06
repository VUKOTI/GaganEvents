import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Crumb {
  name: string;
  path: string;
}

/** Visible breadcrumb trail (the matching BreadcrumbList JSON-LD comes from src/seo/pages.ts). */
export default function Breadcrumbs({ items, tone = "light", className }: { items: Crumb[]; tone?: "light" | "dark"; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("text-sm", className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.path} className="inline-flex items-center gap-1.5">
              {last ? (
                <span aria-current="page" className={tone === "dark" ? "text-cream" : "text-foreground"}>
                  {item.name}
                </span>
              ) : (
                <>
                  <Link
                    to={item.path}
                    className={cn("hover:underline", tone === "dark" ? "text-cream/75 hover:text-gold-light" : "text-muted-foreground hover:text-gold-deep")}
                  >
                    {item.name}
                  </Link>
                  <ChevronRight size={14} aria-hidden="true" className={tone === "dark" ? "text-cream/50" : "text-muted-foreground"} />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
