import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Controller, useFieldArray, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import { ErrorState } from "@/components/QueryStates";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { adminApi, type AdminEvent, type AdminEventInput } from "../adminApi";
import { applyServerErrors, inputClass, selectClass, slugify, toastError } from "../helpers";
import { Button, ConfirmButton, Field, IconButton, ImageField, PageHeader, Panel, StringListField, Toggle } from "../ui";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imageRef = (msg = "Use a bundled image name or an https:// URL") =>
  z.string().trim().max(500).refine((v) => /^[A-Za-z0-9_-]{1,60}$/.test(v) || /^https:\/\/\S+$/i.test(v), msg);

const schema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  slug: z.union([z.literal(""), z.string().trim().max(120).regex(SLUG, "Use lowercase letters, numbers and single hyphens")]),
  subtitle: z.string().trim().max(300),
  category: z.string().min(1, "Choose a category"),
  shortDescription: z.string().trim().min(1, "A short description is required").max(600, "Keep it under 600 characters"),
  overview: z.string().trim().max(6000),
  heroImage: imageRef(),
  featureSections: z.array(
    z.object({
      image: z.union([z.literal(""), imageRef()]),
      subheading: z.string().trim().min(1, "Heading is required").max(200),
      description: z.string().trim().min(1, "Description is required").max(4000),
    }),
  ),
  gallery: z.array(z.string().trim()),
  highlights: z.array(z.string().trim().max(300)),
  timeline: z.array(z.string().trim().max(300)),
  decorDetails: z.string().trim().max(4000),
  budgetRange: z.string().trim().max(100),
  youtubeEmbedLink: z.string().trim().max(300),
  featured: z.boolean(),
  published: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  title: "",
  slug: "",
  subtitle: "",
  category: "",
  shortDescription: "",
  overview: "",
  heroImage: "",
  featureSections: [],
  gallery: [],
  highlights: [],
  timeline: [],
  decorDetails: "",
  budgetRange: "",
  youtubeEmbedLink: "",
  featured: false,
  published: false,
};

const toForm = (e: AdminEvent): FormValues => ({
  title: e.title,
  slug: e.slug,
  subtitle: e.subtitle,
  category: e.category,
  shortDescription: e.shortDescription,
  overview: e.overview,
  heroImage: e.heroImage,
  featureSections: e.featureSections.map((f) => ({ image: f.image ?? "", subheading: f.subheading, description: f.description })),
  gallery: e.gallery,
  highlights: e.highlights,
  timeline: e.timeline,
  decorDetails: e.decorDetails,
  budgetRange: e.budgetRange,
  youtubeEmbedLink: e.youtubeEmbedLink,
  featured: e.featured,
  published: e.published,
});

/** Drop blank list entries before sending. */
const toPayload = (v: FormValues): Partial<AdminEventInput> => {
  const clean = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean);
  const { slug, ...rest } = v;
  return { ...(rest as Omit<AdminEventInput, "slug">), ...(slug ? { slug } : {}), gallery: clean(v.gallery), highlights: clean(v.highlights), timeline: clean(v.timeline) };
};

const firstError = (errors: FieldErrors<FormValues>) => Object.keys(errors)[0];

export default function EventEditorPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [slugTouched, setSlugTouched] = useState(!isNew);

  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: ({ signal }) => adminApi.listCategories(signal) });
  const event = useQuery({
    queryKey: ["admin", "event", id],
    queryFn: ({ signal }) => adminApi.getEvent(id!, signal),
    enabled: !isNew,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });
  const { register, control, handleSubmit, reset, setValue, watch, setError, formState } = form;
  const { errors, isDirty } = formState;
  const sections = useFieldArray({ control, name: "featureSections" });

  // Load the event into the form when it first arrives (or another event is
  // opened). Background refetches never overwrite edits that aren't saved yet.
  const loadedId = useRef<string | null>(null);
  useEffect(() => {
    if (!event.data) return;
    if (loadedId.current !== event.data.id || !form.formState.isDirty) {
      reset(toForm(event.data));
      loadedId.current = event.data.id;
    }
  }, [event.data, reset, form]);

  // The same component stays mounted after "create" navigates to the new
  // event's page: from then on the slug must no longer follow the title.
  useEffect(() => {
    if (!isNew) setSlugTouched(true);
  }, [isNew]);

  // Default a new event to the first category.
  useEffect(() => {
    if (isNew && categories.data?.length && !form.getValues("category")) {
      setValue("category", categories.data[0].slug);
    }
  }, [isNew, categories.data, setValue, form]);

  // Keep the slug in step with the title until it's edited by hand.
  const title = watch("title");
  useEffect(() => {
    if (!slugTouched) setValue("slug", slugify(title ?? ""), { shouldDirty: false });
  }, [title, slugTouched, setValue]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "me" });
    for (const key of [["events"], ["event"], ["categories"]]) queryClient.invalidateQueries({ queryKey: key });
  };

  const save = useMutation({
    mutationFn: (values: FormValues) => (isNew ? adminApi.createEvent(toPayload(values)) : adminApi.updateEvent(id!, toPayload(values))),
    onSuccess: (saved) => {
      invalidate();
      loadedId.current = saved.id;
      reset(toForm(saved));
      if (isNew) {
        toast.success("Event created", { description: saved.published ? "It's live on the website." : "Saved as a draft — publish it when you're ready." });
        navigate(`/admin/events/${saved.id}`, { replace: true });
      } else {
        toast.success("Changes saved", { description: saved.published ? "The website now shows the update." : "This event is still a draft." });
      }
    },
    onError: (err) => {
      if (applyServerErrors(err, setError)) toast.error("Please fix the highlighted fields.");
      else toastError(err, "Couldn't save the event");
    },
  });

  const remove = useMutation({
    mutationFn: () => adminApi.deleteEvent(id!),
    onSuccess: () => {
      invalidate();
      reset(EMPTY);
      toast.success("Event deleted");
      navigate("/admin/events", { replace: true });
    },
    onError: (e) => toastError(e, "Couldn't delete the event"),
  });

  const onSubmit = handleSubmit(
    (values) => save.mutate(values),
    (errs) => {
      toast.error("Please fix the highlighted fields.");
      const name = firstError(errs);
      if (name) document.querySelector<HTMLElement>(`[name="${name}"], #ev-${name}`)?.focus();
    },
  );

  if (!isNew && event.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }
  if (!isNew && event.isError) {
    const missing = event.error instanceof ApiError && event.error.status === 404;
    return missing ? (
      <ErrorState title="Event not found" error={new Error("It may have been deleted.")} />
    ) : (
      <ErrorState title="Couldn't load this event" error={event.error} onRetry={() => event.refetch()} />
    );
  }

  const published = watch("published");
  const slug = watch("slug");
  const savedSlug = event.data?.slug;
  const err = (path: string) => {
    const parts = path.split(".");
    let cur: unknown = errors;
    for (const p of parts) cur = (cur as Record<string, unknown> | undefined)?.[p];
    return (cur as { message?: string } | undefined)?.message;
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <Link to="/admin/events" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft size={14} aria-hidden="true" /> All events
      </Link>
      <PageHeader
        title={isNew ? "New event" : event.data?.title ?? "Edit event"}
        description={isDirty ? "You have unsaved changes." : isNew ? "Fill in the details, then save as a draft or publish." : "All changes saved."}
        actions={
          <>
            {!isNew && savedSlug && event.data?.published && (
              <a href={`/events/${savedSlug}`} target="_blank" rel="noopener">
                <Button>
                  <ExternalLink size={15} aria-hidden="true" /> View on site
                </Button>
              </a>
            )}
            <Button type="submit" variant="primary" loading={save.isPending}>
              <Save size={15} aria-hidden="true" /> {isNew ? (published ? "Create & publish" : "Save draft") : "Save changes"}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Basics">
            <div className="space-y-4">
              <Field label="Title" htmlFor="ev-title" error={err("title")}>
                <input id="ev-title" {...register("title")} className={inputClass} aria-invalid={Boolean(errors.title)} />
              </Field>
              <Field label="Subtitle" htmlFor="ev-subtitle" optional error={err("subtitle")}>
                <input id="ev-subtitle" {...register("subtitle")} className={inputClass} placeholder="A Grand Palace Celebration" />
              </Field>
              <Field
                label="Short description"
                htmlFor="ev-shortDescription"
                error={err("shortDescription")}
                hint={`${(watch("shortDescription") ?? "").length}/600 · shown on event cards and in search results`}
              >
                <textarea id="ev-shortDescription" rows={3} {...register("shortDescription")} className={inputClass} aria-invalid={Boolean(errors.shortDescription)} />
              </Field>
              <Field label="Overview" htmlFor="ev-overview" optional error={err("overview")} hint="The introduction at the top of the event page.">
                <textarea id="ev-overview" rows={6} {...register("overview")} className={inputClass} />
              </Field>
            </div>
          </Panel>

          <Panel title="Feature sections" description="Alternating image-and-text blocks on the event page.">
            <div className="space-y-4">
              {sections.fields.map((f, i) => (
                <fieldset key={f.id} className="rounded-xl border border-border p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <legend className="text-sm font-semibold">Section {i + 1}</legend>
                    <div className="flex gap-1">
                      <IconButton label="Move up" disabled={i === 0} onClick={() => sections.move(i, i - 1)}>
                        ↑
                      </IconButton>
                      <IconButton label="Move down" disabled={i === sections.fields.length - 1} onClick={() => sections.move(i, i + 1)}>
                        ↓
                      </IconButton>
                      <IconButton label={`Remove section ${i + 1}`} onClick={() => sections.remove(i)} className="hover:text-destructive">
                        <Trash2 size={15} />
                      </IconButton>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <Field label="Heading" htmlFor={`fs-${i}-h`} error={err(`featureSections.${i}.subheading`)}>
                      <input id={`fs-${i}-h`} {...register(`featureSections.${i}.subheading`)} className={inputClass} />
                    </Field>
                    <Field label="Text" htmlFor={`fs-${i}-d`} error={err(`featureSections.${i}.description`)}>
                      <textarea id={`fs-${i}-d`} rows={4} {...register(`featureSections.${i}.description`)} className={inputClass} />
                    </Field>
                    <Field label="Image" htmlFor={`fs-${i}-img`} optional error={err(`featureSections.${i}.image`)}>
                      <Controller
                        control={control}
                        name={`featureSections.${i}.image`}
                        render={({ field }) => <ImageField id={`fs-${i}-img`} value={field.value} onChange={field.onChange} error={err(`featureSections.${i}.image`)} allowEmpty />}
                      />
                    </Field>
                  </div>
                </fieldset>
              ))}
              {sections.fields.length < 12 && (
                <Button size="sm" variant="ghost" className="text-gold-deep" onClick={() => sections.append({ image: "", subheading: "", description: "" })}>
                  <Plus size={14} aria-hidden="true" /> Add feature section
                </Button>
              )}
            </div>
          </Panel>

          <Panel title="Highlights & timeline">
            <div className="grid gap-6 md:grid-cols-2">
              <Field label="Highlights" optional>
                <Controller control={control} name="highlights" render={({ field }) => <StringListField values={field.value} onChange={field.onChange} addLabel="Add highlight" placeholder="Live dhol band" />} />
              </Field>
              <Field label="Timeline" optional>
                <Controller control={control} name="timeline" render={({ field }) => <StringListField values={field.value} onChange={field.onChange} addLabel="Add timeline step" placeholder="4:00 PM: Guest arrival" max={40} />} />
              </Field>
            </div>
          </Panel>

          <Panel title="Gallery" description="Shown as a grid; visitors can open each image.">
            <Controller
              control={control}
              name="gallery"
              render={({ field }) => (
                <StringListField
                  values={field.value}
                  onChange={field.onChange}
                  addLabel="Add image"
                  renderInput={(value, set, i) => <ImageField id={`gal-${i}`} value={value} onChange={set} error={err(`gallery.${i}`)} />}
                />
              )}
            />
          </Panel>

          <Panel title="More details">
            <div className="space-y-4">
              <Field label="Décor details" htmlFor="ev-decorDetails" optional error={err("decorDetails")}>
                <textarea id="ev-decorDetails" rows={4} {...register("decorDetails")} className={inputClass} />
              </Field>
              <Field label="YouTube video" htmlFor="ev-youtube" optional error={err("youtubeEmbedLink")} hint="Paste any YouTube link (watch, share or embed).">
                <input id="ev-youtube" {...register("youtubeEmbedLink")} className={inputClass} placeholder="https://www.youtube.com/watch?v=…" />
              </Field>
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Publishing">
            <div className="space-y-4">
              <Controller control={control} name="published" render={({ field }) => <Toggle label="Published" description="Visible on the website" checked={field.value} onChange={field.onChange} />} />
              <Controller control={control} name="featured" render={({ field }) => <Toggle label="Featured" description="Shown on the homepage" checked={field.value} onChange={field.onChange} />} />
              <Button type="submit" variant="primary" className="w-full" loading={save.isPending}>
                <Save size={15} aria-hidden="true" /> {isNew ? "Create event" : "Save changes"}
              </Button>
              {!isNew && (
                <ConfirmButton
                  trigger={
                    <Button variant="danger-outline" className="w-full">
                      <Trash2 size={15} aria-hidden="true" /> Delete event
                    </Button>
                  }
                  title="Delete this event?"
                  description="The event and all of its ratings are permanently deleted. Linked testimonials are kept but unlinked."
                  confirmLabel="Delete event"
                  onConfirm={() => remove.mutateAsync()}
                />
              )}
            </div>
          </Panel>

          <Panel title="Details">
            <div className="space-y-4">
              <Field
                label="Category"
                htmlFor="ev-category"
                error={err("category")}
                hint={
                  <>
                    Need another? <Link to="/admin/categories" className="text-gold-deep underline">Manage categories</Link>
                  </>
                }
              >
                <select id="ev-category" {...register("category")} className={`${selectClass} w-full`} aria-invalid={Boolean(errors.category)}>
                  {!categories.data?.length && <option value="">{categories.isPending ? "Loading…" : "No categories yet"}</option>}
                  {categories.data?.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="URL slug"
                htmlFor="ev-slug"
                error={err("slug")}
                hint={
                  !isNew && savedSlug && slug !== savedSlug
                    ? "Changing the slug breaks existing links to this event."
                    : `/events/${slug || "…"}`
                }
              >
                <input
                  id="ev-slug"
                  {...register("slug", { onChange: () => setSlugTouched(true) })}
                  className={inputClass}
                  aria-invalid={Boolean(errors.slug)}
                />
              </Field>
              <Field label="Budget range" htmlFor="ev-budget" optional error={err("budgetRange")}>
                <input id="ev-budget" {...register("budgetRange")} className={inputClass} placeholder="₹12L - ₹28L" />
              </Field>
            </div>
          </Panel>

          <Panel title="Hero image">
            <Controller
              control={control}
              name="heroImage"
              render={({ field }) => <ImageField id="ev-heroImage" value={field.value} onChange={field.onChange} error={err("heroImage")} />}
            />
            {err("heroImage") && <p className="mt-2 text-xs text-destructive">{err("heroImage")}</p>}
            <p className="mt-2 text-xs text-muted-foreground">Pick a bundled image from the suggestions or paste an https:// image URL.</p>
          </Panel>
        </div>
      </div>
    </form>
  );
}
