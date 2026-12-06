import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, Check, EyeOff, Home, MessageSquareQuote, Plus, Star, Tags, type LucideIcon } from "lucide-react";
import { ErrorState } from "@/components/QueryStates";
import RatingStars from "@/components/RatingStars";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAverage } from "@/lib/format";
import { cn } from "@/lib/utils";
import { adminApi, type RatingStatus } from "../adminApi";
import { useAdminAuth } from "../AdminAuth";
import { STATUS_BADGE, formatDate, toastError } from "../helpers";
import { Badge, Button, PageHeader, Panel } from "../ui";

function StatCard({ icon: Icon, label, value, detail, to, highlight }: { icon: LucideIcon; label: string; value: string | number; detail?: string; to?: string; highlight?: boolean }) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", highlight ? "bg-amber-100 text-amber-800" : "bg-gold/15 text-gold-deep")}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums text-foreground">{value}</p>
      {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
    </>
  );
  const cls = cn(
    "block rounded-2xl border bg-card p-5 shadow-sm transition-colors",
    highlight ? "border-amber-300" : "border-border",
    to && "hover:border-gold",
  );
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default function DashboardPage() {
  const { user } = useAdminAuth();
  const queryClient = useQueryClient();
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: ({ signal }) => adminApi.dashboard(signal),
  });

  const moderate = useMutation({
    mutationFn: ({ id, status }: { id: string; status: RatingStatus }) => adminApi.updateRating(id, status),
    onSuccess: (_r, v) => {
      toast.success(v.status === "approved" ? "Rating approved" : "Rating hidden");
      queryClient.invalidateQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "me" });
    },
    onError: (e) => toastError(e, "Couldn't update the rating"),
  });

  return (
    <>
      <PageHeader
        title={`Welcome back${user ? `, ${user.name.split(" ")[0]}` : ""}`}
        description="An overview of your events, content and guest ratings. Numbers update live."
        actions={
          <>
            <Link to="/admin/homepage">
              <Button>
                <Home size={15} aria-hidden="true" /> Edit homepage
              </Button>
            </Link>
            <Link to="/admin/events/new">
              <Button variant="primary">
                <Plus size={15} aria-hidden="true" /> New event
              </Button>
            </Link>
          </>
        }
      />

      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState title="Couldn't load the dashboard" error={error} onRetry={() => refetch()} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={CalendarDays} label="Published events" value={data.events.published} detail={`${data.events.drafts} drafts · ${data.events.featured} featured`} to="/admin/events" />
            <StatCard icon={Tags} label="Categories" value={data.categories.total} to="/admin/categories" />
            <StatCard icon={MessageSquareQuote} label="Testimonials" value={data.testimonials.published} detail={`${data.testimonials.hidden} hidden`} to="/admin/testimonials" />
            <StatCard
              icon={Star}
              label="Average rating"
              value={data.ratings.approved ? formatAverage(data.ratings.average) : "—"}
              detail={`${data.ratings.approved} approved · ${data.ratings.lastSevenDays} in the last 7 days`}
              to="/admin/ratings"
            />
          </div>

          {data.ratings.pending > 0 && (
            <Link
              to="/admin/ratings?status=pending"
              className="flex items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900 hover:bg-amber-100"
            >
              <span>
                <strong>{data.ratings.pending}</strong> {data.ratings.pending === 1 ? "rating is" : "ratings are"} waiting for review
              </span>
              <span className="text-sm font-semibold">Review now →</span>
            </Link>
          )}

          <div className="grid gap-6 xl:grid-cols-5">
            <Panel title="Recent ratings" description="Latest submissions across all events" className="xl:col-span-3" actions={<Link to="/admin/ratings" className="text-sm font-medium text-gold-deep hover:underline">View all</Link>}>
              {data.recentRatings.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No ratings yet.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {data.recentRatings.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                      <RatingStars value={r.score} size={14} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{r.event?.title ?? "Deleted event"}</p>
                        <p className="truncate text-xs text-muted-foreground">{r.comment || "No comment"} · {formatDate(r.updatedAt, true)}</p>
                      </div>
                      <Badge tone={STATUS_BADGE[r.status].tone}>{STATUS_BADGE[r.status].label}</Badge>
                      {r.status === "pending" && (
                        <div className="flex gap-1">
                          <Button size="sm" onClick={() => moderate.mutate({ id: r.id, status: "approved" })} disabled={moderate.isPending}>
                            <Check size={13} aria-hidden="true" /> Approve
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => moderate.mutate({ id: r.id, status: "hidden" })} disabled={moderate.isPending}>
                            <EyeOff size={13} aria-hidden="true" /> Hide
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Top rated events" description="By approved guest ratings" className="xl:col-span-2">
              {data.topRated.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No rated events yet.</p>
              ) : (
                <ol className="space-y-3">
                  {data.topRated.map((e, i) => (
                    <li key={e.id} className="flex items-center gap-3">
                      <span className="w-5 text-center text-sm font-bold text-gold-deep">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <Link to={`/admin/events/${e.id}`} className="block truncate text-sm font-medium text-foreground hover:text-gold-deep">
                          {e.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {e.category}
                          {!e.published && " · draft"}
                        </p>
                      </div>
                      <span className="text-right text-sm">
                        <span className="font-semibold">★ {formatAverage(e.rating.average)}</span>
                        <span className="block text-xs text-muted-foreground">{e.rating.count} ratings</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </div>

          <Panel title="Events by category">
            {data.categoryBreakdown.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No events yet.</p>
            ) : (
              <div className="space-y-3">
                {data.categoryBreakdown.map((c) => {
                  const max = Math.max(...data.categoryBreakdown.map((x) => x.events));
                  return (
                    <div key={c.slug} className="grid grid-cols-[8rem_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[10rem_1fr_12rem]">
                      <span className="truncate font-medium">{c.name}</span>
                      <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                        <span className="block h-full rounded-full bg-gold" style={{ width: `${(c.events / max) * 100}%` }} />
                      </span>
                      <span className="text-right text-muted-foreground">
                        {c.published}/{c.events} published{c.ratings > 0 && ` · ★ ${formatAverage(c.average)}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
