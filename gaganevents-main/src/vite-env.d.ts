/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_SOCKET_URL?: string;
  /** "socket" (default) or "poll" (set automatically for Vercel builds). */
  readonly VITE_REALTIME?: "socket" | "poll";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
