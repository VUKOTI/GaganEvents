import { useEffect, useId, useState, type FormEvent } from "react";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { ApiError, getErrorMessage, type RatingSummary } from "@/lib/api";
import { useEventRating, useSubmitRating } from "@/hooks/useEventsApi";
import RatingStars from "@/components/RatingStars";
import { formatAverage, formatCount } from "@/lib/format";
import LiveIndicator from "@/components/LiveIndicator";
import { ErrorState } from "@/components/QueryStates";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const SCORE_LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export function RatingBreakdown({ summary }: { summary: RatingSummary }) {
  if (!summary.count) {
    return (
      <div>
        <p className="font-display text-2xl font-semibold text-foreground">No ratings yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Be the first to rate this event.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="text-center sm:min-w-[8rem]">
        <p className="font-display text-5xl font-bold text-foreground">{formatAverage(summary.average)}</p>
        <RatingStars value={summary.average} size={18} className="mt-2" />
        <p className="mt-1 text-sm text-muted-foreground">{formatCount(summary.count)}</p>
      </div>
      <dl className="flex-1 space-y-1.5">
        {[5, 4, 3, 2, 1].map((score) => {
          const n = summary.distribution?.[String(score) as keyof RatingSummary["distribution"]] ?? 0;
          const pct = summary.count ? Math.round((n / summary.count) * 100) : 0;
          return (
            <div key={score} className="flex items-center gap-3 text-sm">
              <dt className="flex w-10 items-center gap-1 text-foreground/80">
                {score} <Star size={12} className="fill-gold text-gold" aria-hidden="true" />
                <span className="sr-only">stars</span>
              </dt>
              <dd className="flex flex-1 items-center gap-3">
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="block h-full rounded-full bg-gold transition-all duration-500" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-16 text-right tabular-nums text-muted-foreground">
                  {n} <span className="sr-only">ratings,</span>({pct}%)
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

function StarInput({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  const [hover, setHover] = useState(0);
  const name = useId();
  const shown = hover || value;
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 text-sm font-semibold text-foreground">Your rating</legend>
      <div className="flex items-center gap-3">
        <div className="flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((score) => (
            <label key={score} className="cursor-pointer p-1" onMouseEnter={() => setHover(score)}>
              <input
                type="radio"
                name={name}
                value={score}
                checked={value === score}
                onChange={() => onChange(score)}
                className="peer sr-only"
                aria-label={`${score} star${score > 1 ? "s" : ""} – ${SCORE_LABELS[score]}`}
              />
              <Star
                size={30}
                aria-hidden="true"
                className={cn(
                  "rounded-sm transition-transform peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2",
                  score <= shown ? "fill-gold text-gold" : "text-gold/40",
                  !disabled && "hover:scale-110",
                )}
              />
            </label>
          ))}
        </div>
        <span className="min-w-[6rem] text-sm text-muted-foreground" aria-hidden="true">
          {shown ? SCORE_LABELS[shown] : "Select 1–5"}
        </span>
      </div>
    </fieldset>
  );
}

/** Live rating summary for an event plus the form to submit or update a rating. */
export default function RatingPanel({ slug, title }: { slug: string; title: string }) {
  const ratingQuery = useEventRating(slug);
  const submit = useSubmitRating(slug);
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const commentId = useId();
  const errorId = useId();

  const yourRating = ratingQuery.data?.yourRating ?? null;
  useEffect(() => {
    if (yourRating) {
      setScore(yourRating.score);
      setComment(yourRating.comment ?? "");
    }
  }, [yourRating]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!score) {
      setFormError("Please choose a star rating from 1 to 5.");
      return;
    }
    submit.mutate(
      { score, comment: comment.trim() || undefined },
      {
        onSuccess: (res) => {
          const v = res.yourRating.visibility;
          if (v === "pending") toast.success("Thanks! Your rating will appear once our team has reviewed it.");
          else if (v === "hidden") toast.info("Your rating was saved, but it isn't shown publicly.");
          else toast.success(res.created ? "Thanks! Your rating has been saved." : "Your rating has been updated.");
        },
        onError: (err) => {
          const details = err instanceof ApiError && err.details.length ? ` ${err.details.map((d) => d.message).join(". ")}.` : "";
          setFormError(`${getErrorMessage(err)}${details}`);
        },
      },
    );
  };

  return (
    <div className="grid gap-8 rounded-3xl bg-card p-6 shadow-luxury ring-1 ring-border/60 md:p-10 lg:grid-cols-2">
      <div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-foreground md:text-3xl">Guest ratings</h2>
          <LiveIndicator />
        </div>
        {ratingQuery.isPending ? (
          <div className="space-y-3" aria-busy="true">
            <span className="sr-only">Loading ratings…</span>
            <Skeleton className="h-12 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
          </div>
        ) : ratingQuery.isError ? (
          <ErrorState compact title="Ratings are unavailable" error={ratingQuery.error} onRetry={() => ratingQuery.refetch()} />
        ) : (
          <div aria-live="polite">
            <RatingBreakdown summary={ratingQuery.data} />
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-5 border-t border-border pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
        <div>
          <h3 className="font-display text-xl font-semibold text-foreground">
            {yourRating ? "Update your rating" : "Rate this event"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Experienced {title}? Share how it went. One rating per browser; you can change it any time.
            {ratingQuery.data?.moderation && " Ratings are reviewed before they appear."}
          </p>
          {yourRating?.visibility === "pending" && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
              Your rating is waiting for review and isn't counted yet.
            </p>
          )}
          {yourRating?.visibility === "hidden" && (
            <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              Your rating isn't shown publicly.
            </p>
          )}
        </div>

        <StarInput value={score} onChange={(v) => { setScore(v); setFormError(null); }} disabled={submit.isPending} />

        <div>
          <label htmlFor={commentId} className="mb-2 block text-sm font-semibold text-foreground">
            Comment <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id={commentId}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            rows={3}
            disabled={submit.isPending}
            aria-describedby={formError ? errorId : undefined}
            className="w-full resize-y rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            placeholder="What stood out for you?"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">{comment.length}/500</p>
        </div>

        {formError && (
          <p id={errorId} role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={submit.isPending || ratingQuery.isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gold-gradient px-6 py-3 font-semibold text-charcoal shadow-sm transition-all hover:shadow-gold disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {submit.isPending && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {submit.isPending ? "Saving…" : yourRating ? "Update rating" : "Submit rating"}
        </button>
      </form>
    </div>
  );
}
