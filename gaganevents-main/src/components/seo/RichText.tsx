import { Fragment } from "react";
import { Link } from "react-router-dom";
import { parseInline, type ContentBlock } from "@/seo/content";

const linkClass = "font-medium text-gold-deep underline underline-offset-4 hover:text-foreground";

/** Text with "[label](/path)" links: internal paths use the router, others open normally. */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((seg, i) =>
        !seg.href ? (
          <Fragment key={i}>{seg.text}</Fragment>
        ) : seg.href.startsWith("/") ? (
          <Link key={i} to={seg.href} className={linkClass}>
            {seg.text}
          </Link>
        ) : (
          <a key={i} href={seg.href} className={linkClass} rel="noopener noreferrer" target="_blank">
            {seg.text}
          </a>
        ),
      )}
    </>
  );
}

/** Article body: headings, paragraphs and lists. */
export function ContentBlocks({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <div className="space-y-5 text-lg leading-relaxed text-foreground/85">
      {blocks.map((b, i) => {
        if (b.type === "h2")
          return (
            <h2 key={i} className="pt-4 font-display text-2xl font-bold text-foreground md:text-3xl">
              {b.text}
            </h2>
          );
        if (b.type === "h3")
          return (
            <h3 key={i} className="pt-2 font-display text-xl font-semibold text-foreground">
              {b.text}
            </h3>
          );
        if (b.type === "ul")
          return (
            <ul key={i} className="list-disc space-y-2 pl-6 marker:text-gold-deep">
              {b.items.map((item) => (
                <li key={item}>
                  <InlineText text={item} />
                </li>
              ))}
            </ul>
          );
        return (
          <p key={i}>
            <InlineText text={b.text} />
          </p>
        );
      })}
    </div>
  );
}
