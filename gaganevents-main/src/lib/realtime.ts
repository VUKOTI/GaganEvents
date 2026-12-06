import type { Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";

/**
 * Live updates (new ratings, edited content) reach open pages in one of two ways:
 *
 *  - "socket": a Socket.IO connection to the long-running API server
 *    (local development, or self-hosting with `npm start`);
 *  - "poll":   the page asks /api/updates every few seconds. Used on Vercel,
 *    where serverless functions can't keep connections open.
 *
 * The mode is fixed at build time (VITE_REALTIME, set automatically on Vercel).
 * Both deliver the same events to the same listeners.
 */
export type RealtimeMode = "socket" | "poll";
export type RealtimeStatus = "connecting" | "live" | "offline";
export type ChangeName = "rating:updated" | "rating:submitted" | "content:updated";
type ChangeListener = (name: ChangeName, payload: unknown) => void;

export const REALTIME_MODE: RealtimeMode = import.meta.env.VITE_REALTIME === "poll" ? "poll" : "socket";
const POLL_INTERVAL_MS = 10_000;
const CHANGE_NAMES: ChangeName[] = ["rating:updated", "rating:submitted", "content:updated"];

let status: RealtimeStatus = "connecting";
const statusListeners = new Set<() => void>();
const changeListeners = new Set<ChangeListener>();
const resyncListeners = new Set<() => void>();
let started = false;

function setStatus(next: RealtimeStatus) {
  if (status === next) return;
  status = next;
  statusListeners.forEach((l) => l());
}
const emit = (name: ChangeName, payload: unknown) => changeListeners.forEach((l) => l(name, payload));
/** Something may have been missed (reconnect, long pause): listeners refetch everything. */
const resync = () => resyncListeners.forEach((l) => l());

/* ------------------------------------------------------------- socket mode */

async function startSocket() {
  const { io } = await import("socket.io-client");
  const url = (import.meta.env.VITE_SOCKET_URL ?? API_BASE_URL) || undefined;
  const socket: Socket = io(url, { path: "/socket.io", transports: ["websocket", "polling"] });
  let hasConnected = false;
  socket.on("connect", () => {
    setStatus("live");
    if (hasConnected) resync();
    hasConnected = true;
  });
  socket.on("disconnect", () => setStatus("offline"));
  socket.on("connect_error", () => setStatus("offline"));
  socket.io.on("reconnect_attempt", () => setStatus("connecting"));
  for (const name of CHANGE_NAMES) socket.on(name, (payload: unknown) => emit(name, payload));
}

/* --------------------------------------------------------------- poll mode */

interface UpdatesResponse {
  data: { now: string; reset: boolean; events: { id: string; name: ChangeName; payload: unknown }[] };
}

function startPolling() {
  let since = "";
  let timer: number | undefined;
  let inFlight = false;
  // Polls overlap slightly on the server, so remember what was already applied.
  const seen = new Set<string>();

  const poll = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      const res = await fetch(`${API_BASE_URL}/api/updates${since ? `?since=${encodeURIComponent(since)}` : ""}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { data } = (await res.json()) as UpdatesResponse;
      if (data.reset) {
        if (since) resync(); // the very first poll just sets the starting point
      } else {
        for (const e of data.events) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          emit(e.name, e.payload);
        }
        if (seen.size > 1000) [...seen].slice(0, 500).forEach((id) => seen.delete(id));
      }
      since = data.now;
      setStatus("live");
    } catch {
      setStatus("offline");
    } finally {
      inFlight = false;
    }
  };

  const schedule = () => {
    window.clearInterval(timer);
    if (document.visibilityState === "visible") timer = window.setInterval(poll, POLL_INTERVAL_MS);
  };
  // Pause in background tabs; catch up as soon as the page is visible again.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void poll();
    schedule();
  });
  window.addEventListener("online", () => void poll());
  void poll();
  schedule();
}

/* ------------------------------------------------------------------ public */

function ensureStarted() {
  if (started) return;
  started = true;
  if (REALTIME_MODE === "poll") startPolling();
  else void startSocket().catch(() => setStatus("offline"));
}

/** Receive live changes. Returns an unsubscribe function. */
export function onChange(listener: ChangeListener) {
  ensureStarted();
  changeListeners.add(listener);
  return () => void changeListeners.delete(listener);
}

/** Called when updates may have been missed and data should be refetched. */
export function onResync(listener: () => void) {
  ensureStarted();
  resyncListeners.add(listener);
  return () => void resyncListeners.delete(listener);
}

export function subscribeStatus(listener: () => void) {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function getStatus(): RealtimeStatus {
  return status;
}
