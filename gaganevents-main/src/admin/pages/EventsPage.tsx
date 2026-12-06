import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { ErrorState } from "@/components/QueryStates";
import { getImage } from "@/lib/images";
import { formatAverage } from "@/lib/format";
import { cn } from "@/lib/utils";
import { adminApi, type AdminEvent } from "../adminApi";
import { formatDate, inputClass, selectClass, toastError, useDebounced } from "../helpers";
import { Badge, Button, ConfirmButton, IconButton, PageHeader, Pagination, TableEmpty, TableSkeleton, Toggle } from "../ui";

export default function EventsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const q = useDebounced(search.trim());
  const filters = {
    q: q || undefined,
    category: params.get("category") || undefined,
    status: params.get("status") || undefined,
    featured: params.get("featured") || undefined,
    sort: params.get("sort") || "updated",
    page: Number(params.get("page") || 1),
    limit: 20,
  };
  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: ({ signal }) => adminApi.listCategories(signal) });
  const events = useQuery({
    queryKey: ["admin", "events", filters],
    queryFn: ({ signal }) => adminApi.listEvents(filters, signal),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"], predicate: (qq) => qq.queryKey[1] !== "me" });
    for (const key of [["events"], ["event"], ["categories"]]) queryClient.invalidateQueries({ queryKey: key });
  };

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<AdminEvent> }) => adminApi.updateEvent(id, body),
    onSuccess: (ev, { body }) => {
      if ("published" in body) toast.success(ev.published ? `“${ev.title}” is now live` : `“${ev.title}” unpublished`);
      if ("featured" in body) toast.success(ev.featured ? `“${ev.title}” featured on the homepage` : `“${ev.title}” removed from featured`);
      invalidate();
    },
    onError: (e) => toastError(e, "Couldn't update the event"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteEvent(id),
    onSuccess: (res) => {
      toast.success("Event deleted", {
        description: `${res.ratingsDeleted} ratings removed${res.testimonialsUnlinked ? `, ${res.testimonialsUnlinked} testimonials unlinked` : ""}.`,
      });
      invalidate();
    },
    onError: (e) => toastError(e, "Couldn't delete the event"),
  });

  const categoryName = (slug: string) => categories.data?.find((c) => c.slug === slug)?.name ?? slug;

  return (
    <>
      <PageHeader
        title="Events"
        description="Create, edit, publish and feature the events shown on the website."
        actions={
          <Link to="/admin/events/new">
            <Button variant="primary">
              <Plus size={15} aria-hidden="true" /> New event
            </Button>
          </Link>
        }
      />

      <div className="mb-4 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="ev-search" className="sr-only">
            Search events
          </label>
          <input id="ev-search" type="search" value={search} onChange={(e) => { setSearch(e.target.value); setFilter("page", ""); }} placeholder="Search title, slug or description" className={`${inputClass} h-10 pl-9`} />
        </div>
        <select aria-label="Category" value={filters.category ?? ""} onChange={(e) => setFilter("category", e.target.value)} className={selectClass}>
          <option value="">All categories</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Status" value={filters.status ?? ""} onChange={(e) => setFilter("status", e.target.value)} className={selectClass}>
          <option value="">Any status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
        <select aria-label="Featured" value={filters.featured ?? ""} onChange={(e) => setFilter("featured", e.target.value)} className={selectClass}>
          <option value="">Featured or not</option>
          <option value="true">Featured</option>
          <option value="false">Not featured</option>
        </select>
        <select aria-label="Sort" value={filters.sort} onChange={(e) => setFilter("sort", e.target.value === "updated" ? "" : e.target.value)} className={selectClass}>
          <option value="updated">Recently updated</option>
          <option value="created">Newest</option>
          <option value="title">Title A–Z</option>
          <option value="rating">Highest rated</option>
        </select>
      </div>

      <div className={cn("rounded-2xl border border-border bg-card p-4", events.isPlaceholderData && "opacity-70")}>
        {events.isPending ? (
          <TableSkeleton cols={6} />
        ) : events.isError ? (
          <ErrorState title="Couldn't load events" error={events.error} onRetry={() => events.refetch()} />
        ) : events.data.data.length === 0 ? (
          <TableEmpty
            title={filters.q || filters.category || filters.status || filters.featured ? "No events match these filters" : "No events yet"}
            description="Events you create appear here. New events start as drafts until you publish them."
            action={
              <Link to="/admin/events/new">
                <Button variant="primary">
                  <Plus size={15} aria-hidden="true" /> Create an event
                </Button>
              </Link>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-3 pr-3 font-medium">Event</th>
                    <th className="pb-3 pr-3 font-medium">Category</th>
                    <th className="pb-3 pr-3 font-medium">Published</th>
                    <th className="pb-3 pr-3 font-medium">Featured</th>
                    <th className="pb-3 pr-3 font-medium">Rating</th>
                    <th className="pb-3 pr-3 font-medium">Updated</th>
                    <th className="pb-3 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {events.data.data.map((ev) => (
                    <tr key={ev.id} className="align-middle">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <img src={getImage(ev.heroImage)} alt="" className="h-11 w-16 shrink-0 rounded-md object-cover" />
                          <div className="min-w-0">
                            <Link to={`/admin/events/${ev.id}`} className="block max-w-[18rem] truncate font-medium text-foreground hover:text-gold-deep">
                              {ev.title}
                            </Link>
                            <p className="truncate text-xs text-muted-foreground">/{ev.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3">{categoryName(ev.category)}</td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2">
                          <Toggle hideLabel label={`Published: ${ev.title}`} checked={ev.published} disabled={update.isPending} onChange={(v) => update.mutate({ id: ev.id, body: { published: v } })} />
                          <Badge tone={ev.published ? "green" : "gray"}>{ev.published ? "Live" : "Draft"}</Badge>
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <IconButton
                          label={ev.featured ? `Remove ${ev.title} from featured` : `Feature ${ev.title}`}
                          aria-pressed={ev.featured}
                          onClick={() => update.mutate({ id: ev.id, body: { featured: !ev.featured } })}
                          disabled={update.isPending}
                        >
                          <Star size={18} className={ev.featured ? "fill-gold text-gold" : ""} />
                        </IconButton>
                      </td>
                      <td className="py-3 pr-3 tabular-nums">
                        {ev.rating.count ? (
                          <>
                            ★ {formatAverage(ev.rating.average)} <span className="text-muted-foreground">({ev.rating.count})</span>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3 text-muted-foreground">{formatDate(ev.updatedAt)}</td>
                      <td className="py-3">
                        <div className="flex justify-end gap-1">
                          <Link to={`/admin/events/${ev.id}`} aria-label={`Edit ${ev.title}`} title="Edit" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                            <Pencil size={16} />
                          </Link>
                          {ev.published && (
                            <a href={`/events/${ev.slug}`} target="_blank" rel="noopener" aria-label={`View ${ev.title} on the website`} title="View on website" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                              <ExternalLink size={16} />
                            </a>
                          )}
                          <ConfirmButton
                            trigger={
                              <IconButton label={`Delete ${ev.title}`} className="hover:text-destructive">
                                <Trash2 size={16} />
                              </IconButton>
                            }
                            title={`Delete “${ev.title}”?`}
                            description={`This permanently deletes the event and its ${ev.rating.count} approved ratings (plus any pending or hidden ones). Linked testimonials are kept but unlinked. This can't be undone.`}
                            confirmLabel="Delete event"
                            onConfirm={() => remove.mutateAsync(ev.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={events.data.meta.page} totalPages={events.data.meta.totalPages} total={events.data.meta.total} onChange={(p) => setFilter("page", String(p))} />
          </>
        )}
      </div>
    </>
  );
}
