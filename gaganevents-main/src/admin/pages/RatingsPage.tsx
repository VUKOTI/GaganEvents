import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Clock, EyeOff, Search, Trash2 } from "lucide-react";
import { ErrorState } from "@/components/QueryStates";
import RatingStars from "@/components/RatingStars";
import { cn } from "@/lib/utils";
import { adminApi, type RatingStatus } from "../adminApi";
import { STATUS_BADGE, formatDate, inputClass, selectClass, toastError, useDebounced } from "../helpers";
import { Badge, Button, ConfirmButton, IconButton, PageHeader, Pagination, TableEmpty, TableSkeleton, Toggle } from "../ui";

const TABS: { value: "" | RatingStatus; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "hidden", label: "Hidden" },
];

type BulkAction = "approve" | "hide" | "pending" | "delete";

/** The moderation switch lives in the homepage settings document. */
function ModerationSetting() {
  const queryClient = useQueryClient();
  const homepage = useQuery({ queryKey: ["admin", "site", "homepage"], queryFn: ({ signal }) => adminApi.getHomepage(signal) });
  const save = useMutation({
    mutationFn: (on: boolean) => {
      const content = homepage.data!.content;
      return adminApi.saveHomepage({ ...content, settings: { ...content.settings, ratingModeration: on } });
    },
    onSuccess: (res) => {
      queryClient.setQueryData(["admin", "site", "homepage"], res);
      queryClient.invalidateQueries({ queryKey: ["site"] });
      toast.success(res.content.settings.ratingModeration ? "New ratings now wait for approval" : "New ratings now appear immediately");
    },
    onError: (e) => toastError(e, "Couldn't change the moderation setting"),
  });
  return (
    <div className="mb-4 rounded-2xl border border-border bg-card p-4">
      <Toggle
        label="Approve ratings before they're shown"
        description="When on, new and edited ratings are held as Pending and don't count toward averages until approved."
        checked={homepage.data?.content.settings.ratingModeration ?? false}
        disabled={!homepage.data || save.isPending}
        onChange={(v) => save.mutate(v)}
      />
    </div>
  );
}

export default function RatingsPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") ?? "") as "" | RatingStatus;
  const [search, setSearch] = useState("");
  const [event, setEvent] = useState("");
  const [score, setScore] = useState("");
  const [withComment, setWithComment] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const q = useDebounced(search.trim());

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [q, status, event, score, withComment]);
  useEffect(() => setSelected(new Set()), [page]);

  const events = useQuery({
    queryKey: ["admin", "events", "options"],
    queryFn: ({ signal }) => adminApi.listEvents({ limit: 100, sort: "title" }, signal).then((r) => r.data),
    staleTime: 60_000,
  });

  const filters = { q: q || undefined, status: status || undefined, event: event || undefined, score: score || undefined, withComment: withComment || undefined, page, limit: 25 };
  const list = useQuery({
    queryKey: ["admin", "ratings", filters],
    queryFn: ({ signal }) => adminApi.listRatings(filters, signal),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"], predicate: (qq) => qq.queryKey[1] !== "me" && qq.queryKey[1] !== "site" });
    for (const key of [["events"], ["event"], ["ratings"]]) queryClient.invalidateQueries({ queryKey: key });
  };

  const moderate = useMutation({
    mutationFn: ({ id, status }: { id: string; status: RatingStatus }) => adminApi.updateRating(id, status),
    onSuccess: (r) => {
      toast.success(r.status === "approved" ? "Rating approved — it now counts toward the average" : r.status === "hidden" ? "Rating hidden from the website" : "Rating moved back to pending");
      invalidate();
    },
    onError: (e) => toastError(e, "Couldn't update the rating"),
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteRating(id),
    onSuccess: () => {
      toast.success("Rating deleted");
      invalidate();
    },
    onError: (e) => toastError(e, "Couldn't delete the rating"),
  });
  const bulk = useMutation({
    mutationFn: (action: BulkAction) => adminApi.bulkRatings([...selected], action),
    onSuccess: (res, action) => {
      const verb = { approve: "approved", hide: "hidden", pending: "moved to pending", delete: "deleted" }[action];
      toast.success(`${res.changed} ${res.changed === 1 ? "rating" : "ratings"} ${verb}`);
      setSelected(new Set());
      invalidate();
    },
    onError: (e) => toastError(e, "Bulk action failed"),
  });

  const setStatus = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set("status", value);
    else next.delete("status");
    setParams(next, { replace: true });
  };

  const rows = list.data?.data ?? [];
  const byStatus = list.data?.meta.byStatus;
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const busy = moderate.isPending || bulk.isPending || remove.isPending;

  return (
    <>
      <PageHeader title="Ratings" description="Review guest ratings. Only approved ratings appear on the site and count toward averages. Changes go live instantly." />

      <ModerationSetting />

      <div role="tablist" aria-label="Rating status" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = t.value ? byStatus?.[t.value] : byStatus ? byStatus.approved + byStatus.pending + byStatus.hidden : undefined;
          const active = status === t.value;
          return (
            <button
              key={t.label}
              role="tab"
              aria-selected={active}
              onClick={() => setStatus(t.value)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                active ? "border-charcoal bg-charcoal text-cream" : "border-border bg-card text-foreground hover:border-gold",
              )}
            >
              {t.label}
              {count !== undefined && (
                <span className={cn("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-white/20" : t.value === "pending" && count > 0 ? "bg-amber-100 text-amber-900" : "bg-muted")}>{count}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mb-4 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto]">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" aria-label="Search comments" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search comments" className={`${inputClass} h-10 pl-9`} />
        </div>
        <select aria-label="Event" value={event} onChange={(e) => setEvent(e.target.value)} className={`${selectClass} lg:max-w-[14rem]`}>
          <option value="">All events</option>
          {events.data?.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
        <select aria-label="Score" value={score} onChange={(e) => setScore(e.target.value)} className={selectClass}>
          <option value="">Any score</option>
          {[5, 4, 3, 2, 1].map((s) => (
            <option key={s} value={s}>
              {s} {s === 1 ? "star" : "stars"}
            </option>
          ))}
        </select>
        <select aria-label="Comment" value={withComment} onChange={(e) => setWithComment(e.target.value)} className={selectClass}>
          <option value="">With or without comment</option>
          <option value="true">With comment</option>
          <option value="false">Without comment</option>
        </select>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-2 z-10 mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-gold/40 bg-card p-3 shadow-md" role="region" aria-label="Bulk actions">
          <span className="mr-2 text-sm font-medium">{selected.size} selected</span>
          <Button size="sm" onClick={() => bulk.mutate("approve")} disabled={busy}>
            <Check size={13} aria-hidden="true" /> Approve
          </Button>
          <Button size="sm" onClick={() => bulk.mutate("hide")} disabled={busy}>
            <EyeOff size={13} aria-hidden="true" /> Hide
          </Button>
          <Button size="sm" onClick={() => bulk.mutate("pending")} disabled={busy}>
            <Clock size={13} aria-hidden="true" /> Mark pending
          </Button>
          <ConfirmButton
            trigger={
              <Button size="sm" variant="danger-outline" disabled={busy}>
                <Trash2 size={13} aria-hidden="true" /> Delete
              </Button>
            }
            title={`Delete ${selected.size} ${selected.size === 1 ? "rating" : "ratings"}?`}
            description="Deleted ratings are removed permanently and averages are recalculated. To keep them on record, hide them instead."
            onConfirm={() => bulk.mutateAsync("delete")}
          />
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())} className="ml-auto">
            Clear selection
          </Button>
        </div>
      )}

      <div className={cn("rounded-2xl border border-border bg-card p-4", list.isPlaceholderData && "opacity-70")}>
        {list.isPending ? (
          <TableSkeleton cols={5} />
        ) : list.isError ? (
          <ErrorState title="Couldn't load ratings" error={list.error} onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <TableEmpty
            title={status === "pending" ? "Nothing waiting for review" : "No ratings match these filters"}
            description={status === "pending" ? "New ratings that need approval will appear here." : undefined}
          />
        ) : (
          <>
            <div className="mb-2 flex items-center gap-3 border-b border-border pb-3">
              <input
                type="checkbox"
                aria-label="Select all ratings on this page"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
                className="h-4 w-4 accent-charcoal"
              />
              <span className="text-xs uppercase tracking-wide text-muted-foreground">Select page</span>
            </div>
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.id} className={cn("flex flex-col gap-3 py-4 md:flex-row md:items-start", selected.has(r.id) && "bg-gold/5")}>
                  <div className="flex min-w-0 flex-1 gap-3">
                    <input type="checkbox" aria-label={`Select rating ${r.score} stars for ${r.event?.title ?? "deleted event"}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="mt-1 h-4 w-4 shrink-0 accent-charcoal" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <RatingStars value={r.score} size={14} />
                        <Badge tone={STATUS_BADGE[r.status].tone}>{STATUS_BADGE[r.status].label}</Badge>
                        <span className="truncate text-sm font-medium text-foreground">{r.event?.title ?? "Deleted event"}</span>
                      </div>
                      <p className={cn("mt-1 text-sm", r.comment ? "text-foreground/85" : "italic text-muted-foreground")}>{r.comment || "No comment"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Visitor {r.client} · {formatDate(r.updatedAt, true)}
                        {r.moderatedAt && ` · moderated ${formatDate(r.moderatedAt, true)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 pl-7 md:pl-0">
                    {r.status !== "approved" && (
                      <Button size="sm" onClick={() => moderate.mutate({ id: r.id, status: "approved" })} disabled={busy}>
                        <Check size={13} aria-hidden="true" /> Approve
                      </Button>
                    )}
                    {r.status !== "hidden" && (
                      <Button size="sm" variant="ghost" onClick={() => moderate.mutate({ id: r.id, status: "hidden" })} disabled={busy}>
                        <EyeOff size={13} aria-hidden="true" /> Hide
                      </Button>
                    )}
                    <ConfirmButton
                      trigger={
                        <IconButton label="Delete rating" className="hover:text-destructive" disabled={busy}>
                          <Trash2 size={15} />
                        </IconButton>
                      }
                      title="Delete this rating?"
                      description="It's removed permanently and the event's average is recalculated. The visitor could rate again later."
                      onConfirm={() => remove.mutateAsync(r.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={list.data.meta.page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} onChange={setPage} />
          </>
        )}
      </div>
    </>
  );
}
