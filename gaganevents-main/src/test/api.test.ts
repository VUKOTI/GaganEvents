import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, type InfiniteData } from "@tanstack/react-query";
import { api, ApiError, type EventDetail, type EventSummary, type Paginated } from "@/lib/api";
import { applyRatingUpdate, queryKeys } from "@/hooks/useEventsApi";

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => vi.restoreAllMocks());

describe("api client", () => {
  it("builds query strings without empty values", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(200, { data: [], meta: { page: 1, limit: 12, total: 0, totalPages: 1, sort: "featured" } }),
    );
    await api.listEvents({ q: "garden party", category: "", sort: "rating", minRating: undefined });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/events?q=garden+party&sort=rating");
  });

  it("surfaces structured API errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(400, {
        error: {
          status: 400,
          code: "VALIDATION_ERROR",
          message: "The request contains invalid values.",
          details: [{ field: "score", message: "score must be between 1 and 5" }],
        },
      }),
    );
    const err = await api.submitRating("x", { score: 9, clientId: "abcdefgh" }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.code).toBe("VALIDATION_ERROR");
    expect(err.details[0].field).toBe("score");
  });

  it("reports network failures instead of returning fallback data", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const err = await api.listCategories().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("NETWORK_ERROR");
  });

  it("treats non-JSON responses (e.g. proxy error pages) as errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    const err = await api.getEvent("x").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(502);
  });
});

describe("applyRatingUpdate", () => {
  const event = (slug: string): EventSummary => ({
    id: slug,
    slug,
    title: slug,
    subtitle: "",
    category: "wedding",
    categoryName: "Wedding",
    shortDescription: "",
    heroImage: "theme-garden",
    budgetRange: "",
    featured: false,
    rating: { average: 0, count: 0 },
  });
  const rating = { average: 4.5, count: 2, distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 } };

  it("patches every cached list, infinite list and detail view of the event", () => {
    const qc = new QueryClient();
    const listKey = queryKeys.events({ featured: true });
    const infKey = queryKeys.eventsInfinite({ sort: "title" });
    const page: Paginated<EventSummary> = {
      data: [event("a"), event("b")],
      meta: { page: 1, limit: 12, total: 2, totalPages: 1, sort: "featured" },
    };
    qc.setQueryData(listKey, page);
    qc.setQueryData<InfiniteData<Paginated<EventSummary>>>(infKey, { pages: [page], pageParams: [1] });
    qc.setQueryData(queryKeys.event("a"), { ...event("a"), rating: { ...rating, count: 0 } } as unknown as EventDetail);

    applyRatingUpdate(qc, "a", rating);

    const list = qc.getQueryData<Paginated<EventSummary>>(listKey)!;
    expect(list.data[0].rating).toEqual(rating);
    expect(list.data[1].rating).toEqual({ average: 0, count: 0 });
    const inf = qc.getQueryData<InfiniteData<Paginated<EventSummary>>>(infKey)!;
    expect(inf.pages[0].data[0].rating.average).toBe(4.5);
    expect(qc.getQueryData<EventDetail>(queryKeys.event("a"))!.rating.count).toBe(2);
  });

  it("invalidates rating-sorted lists so rankings refresh", () => {
    const qc = new QueryClient();
    const rankedKey = queryKeys.events({ sort: "rating", minRating: 1 });
    const plainKey = queryKeys.events({ featured: true });
    const empty = { data: [], meta: { page: 1, limit: 5, total: 0, totalPages: 1, sort: "rating" } };
    qc.setQueryData(rankedKey, empty);
    qc.setQueryData(plainKey, empty);

    applyRatingUpdate(qc, "a", rating);

    expect(qc.getQueryState(rankedKey)!.isInvalidated).toBe(true);
    expect(qc.getQueryState(plainKey)!.isInvalidated).toBe(false);
  });
});
