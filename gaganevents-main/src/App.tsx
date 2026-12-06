import { Suspense, lazy, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import Index from "./pages/Index";
import Services from "./pages/Services";
import ServicePage from "./pages/ServicePage";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import NotFound from "./pages/NotFound";
import { useLiveRatingUpdates } from "./hooks/useEventsApi";
import { SERVICES } from "./seo/services";
import { initAnalytics, trackPageView } from "./lib/analytics";

// The admin panel is loaded only when someone visits /admin, so it adds nothing to the public bundle.
const AdminApp = lazy(() => import("./admin/AdminApp"));
// Event pages load on demand (rating panel, gallery dialog…), keeping the first download small.
const Events = lazy(() => import("./pages/Events"));
const EventDetail = lazy(() => import("./pages/EventDetail"));

initAnalytics();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

/** Scroll to the top on navigation, or to the #hash target when present. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0 });
      return;
    }
    let tries = 0;
    const id = decodeURIComponent(hash.slice(1));
    const timer = window.setInterval(() => {
      const el = document.getElementById(id);
      if (el || ++tries > 20) {
        window.clearInterval(timer);
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [pathname, hash]);
  return null;
}

/** GA4 page views for in-app navigation (no-op unless VITE_GA_MEASUREMENT_ID is set). */
function PageViewTracker() {
  const { pathname } = useLocation();
  useEffect(() => trackPageView(pathname), [pathname]);
  return null;
}

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" role="status">
      <Loader2 className="animate-spin text-gold-deep" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function LiveRatingsBridge() {
  useLiveRatingUpdates();
  return null;
}

/** Old URLs used the theme's title as its id; map them to the new slugs. */
function LegacyThemeRedirect() {
  const { id = "" } = useParams();
  const slug = id
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return <Navigate to={`/events/${slug}`} replace />;
}

function LegacyThemesRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/events${search}`} replace />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner position="top-center" richColors />
      <LiveRatingsBridge />
      <BrowserRouter>
        <ScrollManager />
        <PageViewTracker />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/services" element={<Services />} />
          {SERVICES.map((service) => (
            <Route key={service.slug} path={`/${service.slug}`} element={<ServicePage service={service} />} />
          ))}
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route
            path="/events"
            element={
              <Suspense fallback={<PageFallback />}>
                <Events />
              </Suspense>
            }
          />
          <Route
            path="/events/:slug"
            element={
              <Suspense fallback={<PageFallback />}>
                <EventDetail />
              </Suspense>
            }
          />
          <Route path="/themes" element={<LegacyThemesRedirect />} />
          <Route path="/theme/:id" element={<LegacyThemeRedirect />} />
          <Route
            path="/admin/*"
            element={
              <Suspense
                fallback={
                  <div className="flex min-h-screen items-center justify-center bg-muted/30" role="status">
                    <Loader2 className="animate-spin text-gold-deep" aria-hidden="true" />
                    <span className="sr-only">Loading admin panel…</span>
                  </div>
                }
              >
                <AdminApp />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
