import { useEffect, useSyncExternalStore } from "react";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type Query,
  type QueryClient,
} from "@tanstack/react-query";
import {
  api,
  ApiError,
  type EventDetail,
  type EventListParams,
  type EventRatingState,
  type EventSummary,
  type HomepageContent,
  type Paginated,
  type RatingSummary,
  type RatingUpdatePayload,
} from "@/lib/api";
import { getClientId } from "@/lib/clientId";
import { getSocket, getStatus, subscribeStatus } from "@/lib/realtime";
import { DEFAULT_HOMEPAGE, readCachedHomepage, telHref, writeCachedHomepage } from "@/lib/siteContent";

export const queryKeys = {
  events: (params: EventListParams) => ["events", params] as const,
  eventsInfinite: (params: Omit<EventListParams, "page">) => ["events", "infinite", params] as const,
  event: (slug: string) => ["event", slug] as const,
  eventRating: (slug: string) => ["event-rating", slug] as const,
  categories: ["categories"] as const,
  homepage: ["site", "homepage"] as const,
  testimonials: (params: object) => ["testimonials", params] as const,
};

/** Don't retry requests that can't succeed on retry (validation, not found). */
const retry = (failureCount: number, error: unknown) =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 2;

export function useEvents(params: EventListParams) {
  return useQuery({
    queryKey: queryKeys.events(params),
    queryFn: ({ signal }) => api.listEvents(params, signal),
    retry,
  });
}

export function useInfiniteEvents(params: Omit<EventListParams, "page">) {
  return useInfiniteQuery({
    queryKey: queryKeys.eventsInfinite(params),
    queryFn: ({ pageParam, signal }) => api.listEvents({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    retry,
  });
}

export function useEvent(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.event(slug ?? ""),
    queryFn: ({ signal }) => api.getEvent(slug!, signal),
    enabled: Boolean(slug),
    retry,
  });
}

export function useEventRating(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.eventRating(slug ?? ""),
    queryFn: ({ signal }) => api.getEventRating(slug!, getClientId(), signal),
    enabled: Boolean(slug),
    retry,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: ({ signal }) => api.listCategories(signal),
    staleTime: 5 * 60 * 1000,
    retry,
  });
}

export function useTestimonials(params: { event?: string; featured?: boolean; limit?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.testimonials(params),
    queryFn: ({ signal }) => api.listTestimonials(params, signal),
    staleTime: 5 * 60 * 1000,
    retry,
  });
}

/**
 * Editable homepage copy. Renders immediately with the last copy this browser
 * saw (or the shipped defaults) and swaps in the stored version once loaded.
 */
export function useHomepage() {
  const query = useQuery<HomepageContent>({
    queryKey: queryKeys.homepage,
    queryFn: async ({ signal }) => {
      const { updatedAt: _u, ...content } = await api.getHomepage(signal);
      writeCachedHomepage(content);
      return content;
    },
    placeholderData: () => readCachedHomepage() ?? DEFAULT_HOMEPAGE,
    staleTime: 60 * 1000,
    retry,
  });
  return query.data ?? DEFAULT_HOMEPAGE;
}

/** The first phone number from the editable contact details. */
export function usePrimaryPhone() {
  const { contact } = useHomepage();
  const display = contact.phones[0] ?? "";
  return { display, href: display ? telHref(display) : "" };
}

/** Write a fresh rating summary into every cached query that shows this event. */
export function applyRatingUpdate(queryClient: QueryClient, slug: string, rating: RatingSummary) {
  const patchItem = (item: EventSummary) => (item.slug === slug ? { ...item, rating } : item);

  queryClient.setQueriesData<Paginated<EventSummary> | InfiniteData<Paginated<EventSummary>>>(
    { queryKey: ["events"] },
    (old) => {
      if (!old) return old;
      if ("pages" in old) {
        return { ...old, pages: old.pages.map((p) => ({ ...p, data: p.data.map(patchItem) })) };
      }
      return { ...old, data: old.data.map(patchItem) };
    },
  );
  queryClient.setQueryData<EventDetail>(queryKeys.event(slug), (old) => (old ? { ...old, rating } : old));
  queryClient.setQueryData<EventRatingState>(queryKeys.eventRating(slug), (old) =>
    old ? { ...old, ...rating } : old,
  );

  // Rankings, rating filters and category averages depend on the new numbers;
  // refetch only those (and only if they are on screen).
  const dependsOnRatings = (q: Query) => {
    const params = q.queryKey.at(-1) as EventListParams | undefined;
    return Boolean(params && typeof params === "object" && (params.sort === "rating" || params.minRating));
  };
  queryClient.invalidateQueries({ queryKey: ["events"], predicate: dependsOnRatings, refetchType: "active" });
  queryClient.invalidateQueries({ queryKey: queryKeys.categories, refetchType: "active" });
}

export function useSubmitRating(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { score: number; comment?: string }) =>
      api.submitRating(slug, { ...input, clientId: getClientId() }),
    onSuccess: (result) => {
      const { eventId: _e, slug: _s, ...summary } = result.summary;
      applyRatingUpdate(queryClient, slug, summary);
      queryClient.setQueryData<EventRatingState>(queryKeys.eventRating(slug), (old) =>
        old ? { ...old, ...summary, yourRating: result.yourRating } : old,
      );
    },
  });
}

/**
 * Subscribe once (at the app root) to live rating broadcasts and patch the
 * React Query cache. MongoDB remains the source of truth: after a reconnect
 * every rating-bearing query is refetched to catch anything missed.
 */
export function useLiveRatingUpdates() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getSocket();
    let hasConnected = socket.connected;

    const onUpdate = (payload: RatingUpdatePayload) => {
      if (!payload?.slug || !payload.rating) return;
      applyRatingUpdate(queryClient, payload.slug, payload.rating);
    };
    const onConnect = () => {
      if (hasConnected) {
        for (const key of [["events"], ["event"], ["event-rating"], ["categories"], ["testimonials"], ["site"], ["admin"]]) {
          queryClient.invalidateQueries({ queryKey: key });
        }
      }
      hasConnected = true;
    };

    // Admins changed content: refetch whatever this page is showing.
    const onContent = (payload: { type?: string }) => {
      const keys: Record<string, string[][]> = {
        events: [["events"], ["event"], ["categories"], ["testimonials"]],
        categories: [["categories"], ["events"], ["event"]],
        testimonials: [["testimonials"]],
        site: [["site"], ["event-rating"]],
      };
      for (const key of keys[payload?.type ?? ""] ?? [["events"], ["event"], ["categories"], ["testimonials"], ["site"]]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    };

    socket.on("rating:updated", onUpdate);
    socket.on("content:updated", onContent);
    socket.on("connect", onConnect);
    return () => {
      socket.off("rating:updated", onUpdate);
      socket.off("content:updated", onContent);
      socket.off("connect", onConnect);
    };
  }, [queryClient]);
}

export function useRealtimeStatus() {
  return useSyncExternalStore(subscribeStatus, getStatus, getStatus);
}
