import { Server } from "socket.io";

export const RATING_UPDATED_EVENT = "rating:updated";
export const RATING_SUBMITTED_EVENT = "rating:submitted";
export const CONTENT_UPDATED_EVENT = "content:updated";

/**
 * Attach Socket.IO to the HTTP server. Clients only listen; all writes go
 * through the REST API so MongoDB stays the single source of truth.
 */
export function createRealtime(httpServer, { corsOrigins }) {
  const io = new Server(httpServer, {
    cors: { origin: corsOrigins, methods: ["GET", "POST"] },
    serveClient: false,
  });

  io.on("connection", (socket) => {
    socket.on("error", (err) => console.warn("[realtime] socket error:", err.message));
  });

  return {
    io,
    /** Broadcast an event's fresh rating summary to every connected client. */
    emitRatingUpdate(payload) {
      io.emit(RATING_UPDATED_EVENT, payload);
    },
    /** A visitor submitted a rating (lets the admin moderation queue refresh). */
    emitRatingSubmitted(payload) {
      io.emit(RATING_SUBMITTED_EVENT, payload);
    },
    /** Admins changed content; open pages refetch the affected data. */
    emitContentUpdate(payload) {
      io.emit(CONTENT_UPDATED_EVENT, payload);
    },
  };
}
