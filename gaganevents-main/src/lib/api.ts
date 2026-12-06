/**
 * Typed client for the Gagan Events API (see /server).
 *
 * In development the Vite dev server proxies /api to the backend, so the base
 * URL can stay empty. In production set VITE_API_URL to the API origin when
 * the frontend and API are served from different domains.
 */

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

export type RatingDistribution = Record<"1" | "2" | "3" | "4" | "5", number>;

export interface RatingStats {
  average: number;
  count: number;
}

export interface RatingSummary extends RatingStats {
  distribution: RatingDistribution;
}

export interface EventSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  /** Display name from the managed categories list. */
  categoryName: string;
  shortDescription: string;
  heroImage: string;
  budgetRange: string;
  featured: boolean;
  rating: RatingStats | RatingSummary;
}

export interface FeatureSection {
  image: string;
  subheading: string;
  description: string;
}

export interface EventDetail extends EventSummary {
  overview: string;
  featureSections: FeatureSection[];
  gallery: string[];
  highlights: string[];
  decorDetails: string;
  timeline: string[];
  youtubeEmbedLink: string;
  rating: RatingSummary;
  createdAt: string;
  updatedAt: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sort: EventSort;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  eventCount: number;
  image: string;
  rating: RatingStats;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  message: string;
  event: { slug: string; title: string } | null;
  createdAt: string;
}

export interface YourRating {
  score: number;
  comment: string;
  updatedAt: string;
  /** public = counted in the average; pending = awaiting review; hidden = removed by moderators. */
  visibility: "public" | "pending" | "hidden";
}

export interface EventRatingState extends RatingSummary {
  eventId: string;
  slug: string;
  /** True when new ratings are reviewed before they count. */
  moderation: boolean;
  yourRating: YourRating | null;
}

export interface SubmitRatingResult {
  created: boolean;
  yourRating: YourRating;
  summary: RatingSummary & { eventId: string; slug: string };
}

/** Payload broadcast over Socket.IO whenever a rating is stored. */
export interface RatingUpdatePayload {
  eventId: string;
  slug: string;
  rating: RatingSummary;
}

export type EventSort = "featured" | "rating" | "newest" | "title";

export interface EventListParams {
  q?: string;
  category?: string;
  featured?: boolean;
  minRating?: number;
  sort?: EventSort;
  page?: number;
  limit?: number;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isNotFound() {
    return this.status === 404;
  }
}

const REQUEST_TIMEOUT_MS = 15_000;

function buildQuery(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export interface HomepageContent {
  hero: { eyebrow: string; title: string; highlight: string; subtitle: string; image: string; searchPlaceholder: string };
  categories: { eyebrow: string; title: string; description: string };
  featured: { eyebrow: string; title: string; description: string };
  ratings: { title: string; description: string };
  about: {
    eyebrow: string;
    title: string;
    description: string;
    services: { icon: ServiceIcon; title: string; text: string }[];
  };
  testimonials: { eyebrow: string; title: string };
  cta: { title: string; description: string };
  contact: {
    phones: string[];
    email: string;
    addressLines: string[];
    footerTagline: string;
    social: { instagram: string; youtube: string; facebook: string };
  };
  settings: { ratingModeration: boolean };
}

export const SERVICE_ICONS = ["palette", "utensils", "clipboard", "sparkles", "heart", "camera", "music", "star", "gift", "users"] as const;
export type ServiceIcon = (typeof SERVICE_ICONS)[number];

export async function apiRequest<T>(
  path: string,
  { signal, ...init }: RequestInit & { signal?: AbortSignal } = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", onAbort, { once: true });

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    const timedOut = controller.signal.reason instanceof DOMException && controller.signal.reason.name === "TimeoutError";
    throw new ApiError(
      0,
      timedOut ? "TIMEOUT" : "NETWORK_ERROR",
      timedOut
        ? "The server took too long to respond. Please try again."
        : "We couldn't reach the server. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
  }

  let body: unknown = null;
  const isJson = response.headers.get("content-type")?.includes("application/json");
  if (isJson) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string; details?: ApiErrorDetail[] } } | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? `HTTP_${response.status}`,
      error?.message ??
        (response.status >= 500 || response.status === 0
          ? "The server is unavailable right now. Please try again shortly."
          : `Request failed (${response.status}).`),
      error?.details ?? [],
    );
  }

  if (!isJson || body === null) {
    throw new ApiError(response.status, "INVALID_RESPONSE", "The server sent an unexpected response.");
  }
  return body as T;
}

export const api = {
  listEvents: (params: EventListParams = {}, signal?: AbortSignal) =>
    apiRequest<Paginated<EventSummary>>(`/api/events${buildQuery(params)}`, { signal }),

  getEvent: (slug: string, signal?: AbortSignal) =>
    apiRequest<{ data: EventDetail }>(`/api/events/${encodeURIComponent(slug)}`, { signal }).then((r) => r.data),

  getEventRating: (slug: string, clientId?: string, signal?: AbortSignal) =>
    apiRequest<{ data: EventRatingState }>(
      `/api/events/${encodeURIComponent(slug)}/ratings${buildQuery({ clientId })}`,
      { signal },
    ).then((r) => r.data),

  submitRating: (slug: string, body: { score: number; comment?: string; clientId: string }) =>
    apiRequest<{ data: SubmitRatingResult }>(`/api/events/${encodeURIComponent(slug)}/ratings`, {
      method: "POST",
      body: JSON.stringify(body),
    }).then((r) => r.data),

  listCategories: (signal?: AbortSignal) =>
    apiRequest<{ data: Category[] }>("/api/categories", { signal }).then((r) => r.data),

  getHomepage: (signal?: AbortSignal) =>
    apiRequest<{ data: HomepageContent & { updatedAt: string | null } }>("/api/site/homepage", { signal }).then((r) => r.data),

  listTestimonials: (params: { event?: string; featured?: boolean; limit?: number } = {}, signal?: AbortSignal) =>
    apiRequest<{ data: Testimonial[] }>(`/api/testimonials${buildQuery(params)}`, { signal }).then((r) => r.data),
};

/** Human-friendly message for any thrown value. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}
