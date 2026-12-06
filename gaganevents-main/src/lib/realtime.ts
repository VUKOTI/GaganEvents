import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";

export type RealtimeStatus = "connecting" | "live" | "offline";

const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL ?? API_BASE_URL) || undefined;

let socket: Socket | null = null;
let status: RealtimeStatus = "connecting";
const listeners = new Set<() => void>();

function setStatus(next: RealtimeStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((l) => l());
}

/** Lazily create the shared Socket.IO connection (same origin by default). */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, { path: "/socket.io", transports: ["websocket", "polling"] });
    socket.on("connect", () => setStatus("live"));
    socket.on("disconnect", () => setStatus("offline"));
    socket.on("connect_error", () => setStatus("offline"));
    socket.io.on("reconnect_attempt", () => setStatus("connecting"));
  }
  return socket;
}

export function subscribeStatus(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getStatus(): RealtimeStatus {
  return status;
}
