import { ApiError, apiRequest, type HomepageContent } from "@/lib/api";

/* ------------------------------------------------------------------ types */

export type AdminRole = "admin" | "editor";
export type RatingStatus = "approved" | "pending" | "hidden";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface FeatureSectionInput {
  image: string;
  subheading: string;
  description: string;
}

export interface AdminEventInput {
  title: string;
  slug: string;
  subtitle: string;
  category: string;
  shortDescription: string;
  overview: string;
  heroImage: string;
  featureSections: FeatureSectionInput[];
  gallery: string[];
  highlights: string[];
  decorDetails: string;
  timeline: string[];
  budgetRange: string;
  youtubeEmbedLink: string;
  featured: boolean;
  published: boolean;
}

export interface AdminEvent extends AdminEventInput {
  id: string;
  rating: { average: number; count: number };
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  sortOrder: number;
  eventCount: number;
  publishedCount: number;
}

export interface AdminTestimonial {
  id: string;
  name: string;
  role: string;
  message: string;
  event: { id: string; slug: string; title: string } | null;
  featured: boolean;
  published: boolean;
  createdAt: string;
}

export interface AdminRating {
  id: string;
  score: number;
  comment: string;
  status: RatingStatus;
  event: { id: string; slug: string; title: string } | null;
  client: string;
  createdAt: string;
  updatedAt: string;
  moderatedAt: string | null;
}

export interface AdminMedia {
  id: string;
  url: string;
  filename: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
  createdAt: string;
  usedBy?: { type: "event" | "category" | "site"; id: string; label: string }[];
}

export interface MediaUploadTicket {
  id: string;
  uploadUrl: string;
  fields: Record<string, string | number>;
  maxBytes: number;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paged<T, M = object> {
  data: T[];
  meta: PageMeta & M;
}

export interface Dashboard {
  events: { total: number; published: number; drafts: number; featured: number };
  categories: { total: number };
  testimonials: { total: number; published: number; hidden: number };
  ratings: { total: number; approved: number; pending: number; hidden: number; average: number; lastSevenDays: number };
  topRated: { id: string; slug: string; title: string; category: string; published: boolean; rating: { average: number; count: number } }[];
  recentRatings: AdminRating[];
  categoryBreakdown: { slug: string; name: string; events: number; published: number; ratings: number; average: number }[];
}

/* ----------------------------------------------------------------- client */

let csrfToken = "";
let onUnauthorized: (() => void) | null = null;

export function setCsrfToken(token: string) {
  csrfToken = token;
}

/** Called when the server reports the session has ended (expired, revoked). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function adminRequest<T>(path: string, { method = "GET", body, signal }: { method?: Method; body?: unknown; signal?: AbortSignal } = {}) {
  try {
    const res = await apiRequest<{ data: T }>(`/api/admin${path}`, {
      method,
      signal,
      credentials: "include",
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: method !== "GET" && csrfToken ? { "X-CSRF-Token": csrfToken } : undefined,
    });
    return res;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && !path.startsWith("/auth/")) onUnauthorized?.();
    throw err;
  }
}

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

function qs(params: object) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") s.set(k, String(v));
  const str = s.toString();
  return str ? `?${str}` : "";
}

export const adminApi = {
  // auth
  me: (signal?: AbortSignal) => data(adminRequest<{ user: AdminUser; csrfToken: string }>("/auth/me", { signal })),
  login: (body: { email: string; password: string }) =>
    data(adminRequest<{ user: AdminUser; csrfToken: string }>("/auth/login", { method: "POST", body })),
  logout: () => data(adminRequest<{ signedOut: boolean }>("/auth/logout", { method: "POST" })),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    data(adminRequest<{ updated: boolean }>("/auth/password", { method: "POST", body })),

  dashboard: (signal?: AbortSignal) => data(adminRequest<Dashboard>("/dashboard", { signal })),

  // events
  listEvents: (params: Record<string, string | number | undefined>, signal?: AbortSignal) =>
    adminRequest<AdminEvent[]>(`/events${qs(params)}`, { signal }) as Promise<Paged<AdminEvent>>,
  getEvent: (id: string, signal?: AbortSignal) => data(adminRequest<AdminEvent>(`/events/${id}`, { signal })),
  createEvent: (body: Partial<AdminEventInput>) => data(adminRequest<AdminEvent>("/events", { method: "POST", body })),
  updateEvent: (id: string, body: Partial<AdminEventInput>) =>
    data(adminRequest<AdminEvent>(`/events/${id}`, { method: "PATCH", body })),
  deleteEvent: (id: string) =>
    data(adminRequest<{ ratingsDeleted: number; testimonialsUnlinked: number }>(`/events/${id}`, { method: "DELETE" })),

  // categories
  listCategories: (signal?: AbortSignal) => data(adminRequest<AdminCategory[]>("/categories", { signal })),
  createCategory: (body: Partial<AdminCategory>) => data(adminRequest<AdminCategory>("/categories", { method: "POST", body })),
  updateCategory: (id: string, body: Partial<AdminCategory>) =>
    data(adminRequest<AdminCategory>(`/categories/${id}`, { method: "PATCH", body })),
  deleteCategory: (id: string) => data(adminRequest<{ deleted: boolean }>(`/categories/${id}`, { method: "DELETE" })),

  // testimonials
  listTestimonials: (params: Record<string, string | number | undefined>, signal?: AbortSignal) =>
    adminRequest<AdminTestimonial[]>(`/testimonials${qs(params)}`, { signal }) as Promise<Paged<AdminTestimonial>>,
  createTestimonial: (body: Partial<Omit<AdminTestimonial, "event">> & { event?: string | null }) =>
    data(adminRequest<AdminTestimonial>("/testimonials", { method: "POST", body })),
  updateTestimonial: (id: string, body: Partial<Omit<AdminTestimonial, "event">> & { event?: string | null }) =>
    data(adminRequest<AdminTestimonial>(`/testimonials/${id}`, { method: "PATCH", body })),
  deleteTestimonial: (id: string) => data(adminRequest<{ deleted: boolean }>(`/testimonials/${id}`, { method: "DELETE" })),

  // ratings
  listRatings: (params: Record<string, string | number | undefined>, signal?: AbortSignal) =>
    adminRequest<AdminRating[]>(`/ratings${qs(params)}`, { signal }) as Promise<
      Paged<AdminRating, { byStatus: Record<RatingStatus, number> }>
    >,
  updateRating: (id: string, status: RatingStatus) =>
    data(adminRequest<AdminRating>(`/ratings/${id}`, { method: "PATCH", body: { status } })),
  deleteRating: (id: string) => data(adminRequest<{ deleted: boolean }>(`/ratings/${id}`, { method: "DELETE" })),
  bulkRatings: (ids: string[], action: "approve" | "hide" | "pending" | "delete") =>
    data(adminRequest<{ changed: number }>("/ratings/bulk", { method: "POST", body: { ids, action } })),

  // homepage
  getHomepage: (signal?: AbortSignal) =>
    data(adminRequest<{ content: HomepageContent; updatedAt: string | null }>("/site/homepage", { signal })),
  saveHomepage: (content: HomepageContent) =>
    data(adminRequest<{ content: HomepageContent; updatedAt: string }>("/site/homepage", { method: "PUT", body: content })),

  // media (Cloudinary)
  mediaConfig: (signal?: AbortSignal) => data(adminRequest<{ enabled: boolean; maxBytes: number }>("/media/config", { signal })),
  listMedia: (params: Record<string, string | number | undefined>, signal?: AbortSignal) =>
    adminRequest<AdminMedia[]>(`/media${qs(params)}`, { signal }) as Promise<Paged<AdminMedia, { enabled: boolean }>>,
  startUpload: (filename: string) => data(adminRequest<MediaUploadTicket>("/media/uploads", { method: "POST", body: { filename: filename.slice(0, 300) } })),
  completeUpload: (id: string, publicId: string) =>
    data(adminRequest<AdminMedia>(`/media/uploads/${id}/complete`, { method: "POST", body: { publicId } })),
  deleteMedia: (id: string) => data(adminRequest<{ deleted: boolean }>(`/media/${id}`, { method: "DELETE" })),

  // team
  listUsers: (signal?: AbortSignal) => data(adminRequest<AdminUser[]>("/users", { signal })),
  createUser: (body: { email: string; name: string; role: AdminRole; password: string }) =>
    data(adminRequest<AdminUser>("/users", { method: "POST", body })),
  updateUser: (id: string, body: Partial<Pick<AdminUser, "name" | "role" | "active">>) =>
    data(adminRequest<AdminUser>(`/users/${id}`, { method: "PATCH", body })),
  resetUserPassword: (id: string, password: string) =>
    data(adminRequest<{ updated: boolean }>(`/users/${id}/password`, { method: "POST", body: { password } })),
};
