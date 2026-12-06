import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import {
  getPrerenderedPages,
  renderPageHtml,
  renderPagesSitemap,
  renderRobots,
  renderSitemapIndex,
} from "./src/seo/prerender";
import { renderHeadHtml } from "./src/seo/head";
import { normalizeSiteUrl } from "./src/seo/site";

/**
 * SEO at build time: one HTML file per public page (own title, description,
 * canonical, social tags, JSON-LD and crawlable content), plus robots.txt and
 * sitemaps. See src/seo/prerender.ts. In development the homepage tags are
 * injected so the dev server behaves the same.
 */
function seo(siteUrl: string, verification: string): Plugin[] {
  return [
    {
      name: "gagan-seo-dev",
      apply: "serve",
      transformIndexHtml(html) {
        const home = getPrerenderedPages(siteUrl)[0];
        return html
          .replace("<!--verification-->", verification)
          .replace("<!--seo-head-->", renderHeadHtml(home.seo, siteUrl))
          .replace("<!--seo-body-->", "");
      },
    },
    {
      name: "gagan-seo-prerender",
      apply: "build",
      enforce: "post",
      transformIndexHtml(html) {
        return html.replace("<!--verification-->", verification);
      },
      generateBundle(_options, bundle) {
        const shell = bundle["index.html"];
        if (!shell || shell.type !== "asset") return;
        const template = String(shell.source);
        const pages = getPrerenderedPages(siteUrl);
        for (const page of pages) {
          const html = renderPageHtml(template, page, siteUrl);
          if (page.file === "index.html") shell.source = html;
          else this.emitFile({ type: "asset", fileName: page.file, source: html });
        }
        this.emitFile({ type: "asset", fileName: "sitemap.xml", source: renderSitemapIndex(siteUrl) });
        this.emitFile({ type: "asset", fileName: "sitemap-pages.xml", source: renderPagesSitemap(siteUrl, pages) });
        this.emitFile({ type: "asset", fileName: "robots.txt", source: renderRobots(siteUrl) });
      },
    },
  ];
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Where the dev server forwards /api and /socket.io (the Express backend in /server).
  const apiTarget = env.VITE_DEV_API_PROXY || "http://localhost:5000";
  // Vercel Functions can't hold Socket.IO connections, so builds on Vercel
  // poll /api/updates for live changes instead (see src/lib/realtime.ts).
  const realtime = env.VITE_REALTIME || (process.env.VERCEL ? "poll" : "socket");
  // Public address used in canonical URLs, sitemaps and social tags. Set SITE_URL
  // when a custom domain is connected; on Vercel it defaults to the project's
  // production domain.
  const siteUrl = normalizeSiteUrl(env.SITE_URL || env.VITE_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL);
  // Optional ownership tags for Bing Webmaster Tools / an additional Search Console property.
  const escapeAttr = (v: string) => v.replace(/[^A-Za-z0-9_\-=+/.:]/g, "");
  const verification = [
    env.GOOGLE_SITE_VERIFICATION && `<meta name="google-site-verification" content="${escapeAttr(env.GOOGLE_SITE_VERIFICATION)}" />`,
    env.BING_SITE_VERIFICATION && `<meta name="msvalidate.01" content="${escapeAttr(env.BING_SITE_VERIFICATION)}" />`,
  ]
    .filter(Boolean)
    .join(" ");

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
      "import.meta.env.VITE_SITE_URL": JSON.stringify(siteUrl),
    },
    plugins: [react(), ...seo(siteUrl, verification)],
    build: {
      rollupOptions: {
        output: {
          // Long-lived vendor chunks: they change rarely, so returning visitors keep them cached.
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/.test(id)) return "react";
            if (id.includes("framer-motion") || id.includes("motion-dom") || id.includes("motion-utils")) return "motion";
            if (id.includes("@tanstack")) return "query";
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
