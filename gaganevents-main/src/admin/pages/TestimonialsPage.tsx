import { useEffect, useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorState } from "@/components/QueryStates";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { adminApi, type AdminTestimonial } from "../adminApi";
import { formatDate, inputClass, selectClass, toastError, useDebounced } from "../helpers";
import { Badge, Button, ConfirmButton, Field, IconButton, PageHeader, Pagination, TableEmpty, TableSkeleton, Toggle } from "../ui";

type Draft = { name: string; role: string; message: string; event: string; featured: boolean; published: boolean };
const EMPTY: Draft = { name: "", role: "", message: "", event: "", featured: false, published: true };

/** All events (published or not) for the "linked event" selects. */
function useEventOptions() {
  return useQuery({
    queryKey: ["admin", "events", "options"],
    queryFn: ({ signal }) => adminApi.listEvents({ limit: 100, sort: "title" }, signal).then((r) => r.data),
    staleTime: 60_000,
  });
}

function TestimonialDialog({ open, onOpenChange, testimonial }: { open: boolean; onOpenChange: (o: boolean) => void; testimonial: AdminTestimonial | null }) {
  const queryClient = useQueryClient();
  const events = useEventOptions();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setDraft(
      testimonial
        ? { name: testimonial.name, role: testimonial.role, message: testimonial.message, event: testimonial.event?.id ?? "", featured: testimonial.featured, published: testimonial.published }
        : EMPTY,
    );
  }, [open, testimonial]);

  const save = useMutation({
    mutationFn: () => {
      const body = { ...draft, event: draft.event || null };
      return testimonial ? adminApi.updateTestimonial(testimonial.id, body) : adminApi.createTestimonial(body);
    },
    onSuccess: () => {
      toast.success(testimonial ? "Testimonial updated" : "Testimonial added");
      queryClient.invalidateQueries({ queryKey: ["admin", "testimonials"] });
      queryClient.invalidateQueries({ queryKey: ["testimonials"] });
      onOpenChange(false);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.details.length) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      else toastError(err, "Couldn't save the testimonial");
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!draft.name.trim()) next.name = "Name is required";
    if (!draft.message.trim()) next.message = "Message is required";
    if (draft.message.length > 1500) next.message = "Keep it under 1500 characters";
    setErrors(next);
    if (!Object.keys(next).length) save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{testimonial ? "Edit testimonial" : "New testimonial"}</DialogTitle>
          <DialogDescription>Only add genuine feedback you have permission to publish.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Client name" htmlFor="t-name" error={errors.name}>
              <input id="t-name" autoFocus value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} className={inputClass} aria-invalid={Boolean(errors.name)} />
            </Field>
            <Field label="Role / context" htmlFor="t-role" optional error={errors.role}>
              <input id="t-role" value={draft.role} onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))} className={inputClass} placeholder="CEO, TechCorp" />
            </Field>
          </div>
          <Field label="Message" htmlFor="t-msg" error={errors.message} hint={`${draft.message.length}/1500`}>
            <textarea id="t-msg" rows={5} value={draft.message} onChange={(e) => setDraft((d) => ({ ...d, message: e.target.value }))} className={inputClass} aria-invalid={Boolean(errors.message)} />
          </Field>
          <Field label="Linked event" htmlFor="t-event" optional error={errors.event} hint="Linked testimonials also appear on that event's page.">
            <select id="t-event" value={draft.event} onChange={(e) => setDraft((d) => ({ ...d, event: e.target.value }))} className={`${selectClass} w-full`}>
              <option value="">None</option>
              {events.data?.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                  {!ev.published && " (draft)"}
                </option>
              ))}
            </select>
          </Field>
          <div className="space-y-3 rounded-xl bg-muted/50 p-4">
            <Toggle label="Published" description="Show on the website" checked={draft.published} onChange={(v) => setDraft((d) => ({ ...d, published: v }))} />
            <Toggle label="Featured" description="Shown first in the homepage slider" checked={draft.featured} onChange={(v) => setDraft((d) => ({ ...d, featured: v }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button onClick={() => onOpenChange(false)} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={save.isPending}>
              {testimonial ? "Save changes" : "Add testimonial"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function TestimonialsPage() {
  const queryClient = useQueryClient();
  const events = useEventOptions();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [event, setEvent] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminTestimonial | null>(null);
  const [open, setOpen] = useState(false);
  const q = useDebounced(search.trim());
  useEffect(() => setPage(1), [q, status, event]);

  const params = { q: q || undefined, status: status || undefined, event: event || undefined, page, limit: 20 };
  const list = useQuery({
    queryKey: ["admin", "testimonials", params],
    queryFn: ({ signal }) => adminApi.listTestimonials(params, signal),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "testimonials"] });
    queryClient.invalidateQueries({ queryKey: ["testimonials"] });
  };
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<AdminTestimonial> }) => adminApi.updateTestimonial(id, body as never),
    onSuccess: (t, { body }) => {
      if ("published" in body) toast.success(t.published ? "Testimonial published" : "Testimonial hidden from the website");
      if ("featured" in body) toast.success(t.featured ? "Testimonial featured" : "Removed from featured");
      invalidate();
    },
    onError: (e) => toastError(e, "Couldn't update the testimonial"),
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteTestimonial(id),
    onSuccess: () => {
      toast.success("Testimonial deleted");
      invalidate();
    },
    onError: (e) => toastError(e, "Couldn't delete the testimonial"),
  });

  const openDialog = (t: AdminTestimonial | null) => {
    setEditing(t);
    setOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Testimonials"
        description="Client quotes shown on the homepage and event pages."
        actions={
          <Button variant="primary" onClick={() => openDialog(null)}>
            <Plus size={15} aria-hidden="true" /> New testimonial
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" aria-label="Search testimonials" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or message" className={`${inputClass} h-10 pl-9`} />
        </div>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
          <option value="">All</option>
          <option value="published">Published</option>
          <option value="hidden">Hidden</option>
        </select>
        <select aria-label="Event" value={event} onChange={(e) => setEvent(e.target.value)} className={`${selectClass} sm:max-w-[14rem]`}>
          <option value="">Any event</option>
          {events.data?.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      <div className={cn("rounded-2xl border border-border bg-card p-4", list.isPlaceholderData && "opacity-70")}>
        {list.isPending ? (
          <TableSkeleton cols={4} />
        ) : list.isError ? (
          <ErrorState title="Couldn't load testimonials" error={list.error} onRetry={() => list.refetch()} />
        ) : list.data.data.length === 0 ? (
          <TableEmpty
            title={q || status || event ? "No testimonials match these filters" : "No testimonials yet"}
            action={
              <Button variant="primary" onClick={() => openDialog(null)}>
                <Plus size={15} aria-hidden="true" /> Add one
              </Button>
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-border">
              {list.data.data.map((t) => (
                <li key={t.id} className="flex flex-col gap-3 py-4 md:flex-row md:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-foreground">{t.name}</p>
                      {t.role && <span className="text-sm text-muted-foreground">· {t.role}</span>}
                      <Badge tone={t.published ? "green" : "gray"}>{t.published ? "Published" : "Hidden"}</Badge>
                      {t.featured && <Badge tone="gold">Featured</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-foreground/80">“{t.message}”</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.event ? `Linked to ${t.event.title}` : "Not linked to an event"} · Added {formatDate(t.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Toggle hideLabel label={`Published: ${t.name}`} checked={t.published} disabled={update.isPending} onChange={(v) => update.mutate({ id: t.id, body: { published: v } })} />
                    <IconButton label={t.featured ? `Unfeature ${t.name}` : `Feature ${t.name}`} aria-pressed={t.featured} onClick={() => update.mutate({ id: t.id, body: { featured: !t.featured } })}>
                      <Star size={17} className={t.featured ? "fill-gold text-gold" : ""} />
                    </IconButton>
                    <IconButton label={`Edit testimonial from ${t.name}`} onClick={() => openDialog(t)}>
                      <Pencil size={16} />
                    </IconButton>
                    <ConfirmButton
                      trigger={
                        <IconButton label={`Delete testimonial from ${t.name}`} className="hover:text-destructive">
                          <Trash2 size={16} />
                        </IconButton>
                      }
                      title="Delete this testimonial?"
                      description="It's removed from the website permanently. To keep it but stop showing it, switch it to hidden instead."
                      confirmLabel="Delete"
                      onConfirm={() => remove.mutateAsync(t.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={list.data.meta.page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} onChange={setPage} />
          </>
        )}
      </div>
      <TestimonialDialog open={open} onOpenChange={setOpen} testimonial={editing} />
    </>
  );
}
