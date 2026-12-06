import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Where the dev server forwards /api and /socket.io (the Express backend in /server).
  const apiTarget = env.VITE_DEV_API_PROXY || "http://localhost:5000";
  // Vercel Functions can't hold Socket.IO connections, so builds on Vercel
  // poll /api/updates for live changes instead (see src/lib/realtime.ts).
  const realtime = env.VITE_REALTIME || (process.env.VERCEL ? "poll" : "socket");

  return {
    server: {
      host: "::",
      port: 8080,
      hmr: {
        overlay: false,
      },
      proxy: {
        "/api": { target: apiTarget, changeOrigin: true },
        "/socket.io": { target: apiTarget, changeOrigin: true, ws: true },
      },
    },
    preview: {
      port: 8080,
      proxy: {
        "/api": { target: apiTarget, changeOrigin: true },
        "/socket.io": { target: apiTarget, changeOrigin: true, ws: true },
      },
    },
    define: {
      "import.meta.env.VITE_REALTIME": JSON.stringify(realtime),
    },
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
