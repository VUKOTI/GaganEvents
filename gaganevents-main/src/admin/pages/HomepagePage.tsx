import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Plus, RotateCcw, Trash2 } from "lucide-react";
import { ErrorState } from "@/components/QueryStates";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, SERVICE_ICONS, type HomepageContent, type ServiceIcon } from "@/lib/api";
import { DEFAULT_HOMEPAGE } from "@/lib/siteContent";
import { adminApi } from "../adminApi";
import { formatDate, inputClass, selectClass, toastError } from "../helpers";
import { Button, Field, IconButton, ImageField, PageHeader, Panel, StringListField } from "../ui";

type Errors = Record<string, string>;

/** Immutable set by dotted path, e.g. set(c, "hero.title", "Hi"). */
function setPath<T>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split(".");
  const source = obj as Record<string, unknown>;
  const copy: Record<string, unknown> = Array.isArray(obj) ? ([...obj] as unknown as Record<string, unknown>) : { ...source };
  copy[head] = rest.length ? setPath(source[head], rest.join("."), value) : value;
  return copy as T;
}
function getPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}

const SECTIONS = [
  { id: "hero", label: "Hero" },
  { id: "sections", label: "Section headings" },
  { id: "about", label: "About & services" },
  { id: "contact", label: "Contact & footer" },
];

export default function HomepagePage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "site", "homepage"], queryFn: ({ signal }) => adminApi.getHomepage(signal) });
  const [draft, setDraft] = useState<HomepageContent | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (query.data && !draft) setDraft(query.data.content);
  }, [query.data, draft]);

  const dirty = useMemo(() => Boolean(draft && query.data && JSON.stringify(draft) !== JSON.stringify(query.data.content)), [draft, query.data]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = useMutation({
    mutationFn: (content: HomepageContent) => adminApi.saveHomepage(content),
    onSuccess: (res) => {
      queryClient.setQueryData(["admin", "site", "homepage"], res);
      queryClient.invalidateQueries({ queryKey: ["site"] });
      setDraft(res.content);
      setErrors({});
      toast.success("Homepage updated", { description: "Changes are live on the website." });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.details.length) {
        setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
        toast.error("Some fields need attention", { description: err.details[0]?.message });
      } else toastError(err, "Couldn't save the homepage");
    },
  });

  if (query.isPending || (!draft && !query.isError)) {
    return (
      <>
        <PageHeader title="Homepage" />
        <div className="space-y-4" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      </>
    );
  }
  if (query.isError || !draft) {
    return (
      <>
        <PageHeader title="Homepage" />
        <ErrorState title="Couldn't load homepage content" error={query.error} onRetry={() => query.refetch()} />
      </>
    );
  }

  const set = (path: string, value: unknown) => {
    setDraft((d) => (d ? setPath(d, path, value) : d));
    if (errors[path]) setErrors(({ [path]: _removed, ...rest }) => rest);
  };
  const str = (path: string) => (getPath(draft, path) as string) ?? "";
  const listErrors = (path: string, n: number) => Array.from({ length: n }, (_, i) => errors[`${path}.${i}`]);

  const text = (path: string, label: string, opts: { optional?: boolean; hint?: string; multiline?: boolean; placeholder?: string } = {}) => {
    const id = `hp-${path.replace(/\./g, "-")}`;
    const common = {
      id,
      value: str(path),
      placeholder: opts.placeholder,
      className: inputClass,
      "aria-invalid": Boolean(errors[path]),
      onChange: (e: { target: { value: string } }) => set(path, e.target.value),
    };
    return (
      <Field label={label} htmlFor={id} optional={opts.optional} hint={opts.hint} error={errors[path]}>
        {opts.multiline ? <textarea rows={3} {...common} /> : <input {...common} />}
      </Field>
    );
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(draft);
  };

  const services = draft.about.services;

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        title="Homepage"
        description={
          <>
            Edit the text and contact details shown on the website.
            {query.data.updatedAt && ` Last saved ${formatDate(query.data.updatedAt, true)}.`}
          </>
        }
        actions={
          <a href="/" target="_blank" rel="noopener">
            <Button>
              <ExternalLink size={15} aria-hidden="true" /> View site
            </Button>
          </a>
        }
      />

      <nav aria-label="Homepage sections" className="mb-4 flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full border border-border bg-card px-3 py-1 text-sm hover:border-gold">
            {s.label}
          </a>
        ))}
      </nav>

      <div className="space-y-6 pb-24">
        <div id="hero" className="scroll-mt-20">
          <Panel title="Hero" description="The large banner at the top of the homepage.">
            <div className="grid gap-4 md:grid-cols-2">
              {text("hero.eyebrow", "Eyebrow", { optional: true, placeholder: "Gagan Events presents" })}
              {text("hero.searchPlaceholder", "Search box placeholder", { optional: true })}
              {text("hero.title", "Headline")}
              {text("hero.highlight", "Highlighted words", { optional: true, hint: "Shown in gold after the headline." })}
              <div className="md:col-span-2">{text("hero.subtitle", "Subtitle", { optional: true, multiline: true })}</div>
              <Field label="Background image" htmlFor="hp-hero-image" error={errors["hero.image"]} className="md:col-span-2">
                <ImageField id="hp-hero-image" value={draft.hero.image} onChange={(v) => set("hero.image", v)} error={errors["hero.image"]} />
              </Field>
            </div>
          </Panel>
        </div>

        <div id="sections" className="scroll-mt-20 space-y-6">
          <Panel title="Categories section">
            <div className="grid gap-4 md:grid-cols-2">
              {text("categories.eyebrow", "Eyebrow", { optional: true })}
              {text("categories.title", "Title")}
              <div className="md:col-span-2">{text("categories.description", "Description", { optional: true, multiline: true })}</div>
            </div>
          </Panel>
          <Panel title="Featured events section" description="Events marked as featured appear here.">
            <div className="grid gap-4 md:grid-cols-2">
              {text("featured.eyebrow", "Eyebrow", { optional: true })}
              {text("featured.title", "Title")}
              <div className="md:col-span-2">{text("featured.description", "Description", { optional: true, multiline: true })}</div>
            </div>
          </Panel>
          <Panel title="Ratings section">
            <div className="grid gap-4 md:grid-cols-2">
              {text("ratings.title", "Title")}
              {text("ratings.description", "Description", { optional: true })}
            </div>
          </Panel>
          <Panel title="Testimonials section">
            <div className="grid gap-4 md:grid-cols-2">
              {text("testimonials.eyebrow", "Eyebrow", { optional: true })}
              {text("testimonials.title", "Title")}
            </div>
          </Panel>
          <Panel title="Call to action" description="The banner near the bottom of the page.">
            <div className="grid gap-4 md:grid-cols-2">
              {text("cta.title", "Title")}
              {text("cta.description", "Description", { optional: true })}
            </div>
          </Panel>
        </div>

        <div id="about" className="scroll-mt-20">
          <Panel title="About & services">
            <div className="grid gap-4 md:grid-cols-2">
              {text("about.eyebrow", "Eyebrow", { optional: true })}
              {text("about.title", "Title")}
              <div className="md:col-span-2">{text("about.description", "Description", { optional: true, multiline: true })}</div>
            </div>
            <h3 className="mb-2 mt-6 text-sm font-semibold text-foreground">Services ({services.length}/6)</h3>
            {errors["about.services"] && <p className="mb-2 text-xs text-destructive">{errors["about.services"]}</p>}
            <div className="space-y-3">
              {services.map((s, i) => (
                <fieldset key={i} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-[9rem_1fr_auto]">
                  <legend className="sr-only">Service {i + 1}</legend>
                  <Field label="Icon" htmlFor={`svc-icon-${i}`}>
                    <select id={`svc-icon-${i}`} value={s.icon} onChange={(e) => set(`about.services.${i}.icon`, e.target.value as ServiceIcon)} className={`${selectClass} w-full`}>
                      {SERVICE_ICONS.map((icon) => (
                        <option key={icon} value={icon}>
                          {icon}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid gap-3">
                    {text(`about.services.${i}.title`, "Title")}
                    {text(`about.services.${i}.text`, "Text")}
                  </div>
                  <div className="flex items-start sm:pt-6">
                    <IconButton label={`Remove service ${i + 1}`} onClick={() => set("about.services", services.filter((_, j) => j !== i))} className="hover:text-destructive">
                      <Trash2 size={16} />
                    </IconButton>
                  </div>
                </fieldset>
              ))}
            </div>
            {services.length < 6 && (
              <Button size="sm" variant="ghost" className="mt-3 text-gold-deep" onClick={() => set("about.services", [...services, { icon: "sparkles", title: "", text: "" }])}>
                <Plus size={14} aria-hidden="true" /> Add service
              </Button>
            )}
          </Panel>
        </div>

        <div id="contact" className="scroll-mt-20">
          <Panel title="Contact & footer" description="Used in the navigation bar, call buttons, event pages and footer.">
            <div className="grid gap-6 md:grid-cols-2">
              <Field label="Phone numbers" hint="The first number is used for the call buttons. Up to 4." error={errors["contact.phones"]}>
                <StringListField values={draft.contact.phones} onChange={(v) => set("contact.phones", v)} addLabel="Add phone" placeholder="+91 98765 43210" max={4} errors={listErrors("contact.phones", draft.contact.phones.length)} />
              </Field>
              <Field label="Address lines" hint="Up to 4 lines." error={errors["contact.addressLines"]}>
                <StringListField values={draft.contact.addressLines} onChange={(v) => set("contact.addressLines", v)} addLabel="Add line" max={4} errors={listErrors("contact.addressLines", draft.contact.addressLines.length)} />
              </Field>
              {text("contact.email", "E-mail", { optional: true, placeholder: "hello@example.com" })}
              {text("contact.footerTagline", "Footer tagline", { optional: true })}
              {text("contact.social.instagram", "Instagram link", { optional: true, placeholder: "https://instagram.com/…" })}
              {text("contact.social.youtube", "YouTube link", { optional: true, placeholder: "https://youtube.com/…" })}
              {text("contact.social.facebook", "Facebook link", { optional: true, placeholder: "https://facebook.com/…" })}
            </div>
          </Panel>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {dirty ? "You have unsaved changes." : "All changes saved."}
          </p>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setDraft({ ...DEFAULT_HOMEPAGE, settings: draft.settings });
                setErrors({});
                toast.info("Default text restored", { description: "Review it, then save to publish." });
              }}
              disabled={save.isPending}
              variant="ghost"
            >
              <RotateCcw size={14} aria-hidden="true" /> Restore defaults
            </Button>
            <Button
              onClick={() => {
                setDraft(query.data.content);
                setErrors({});
              }}
              disabled={!dirty || save.isPending}
            >
              Discard
            </Button>
            <Button type="submit" variant="primary" loading={save.isPending} disabled={!dirty}>
              Save & publish
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
