import { useEffect } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { AdminAuthProvider, RequireAdmin } from "./AdminAuth";
import AdminLayout from "./AdminLayout";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import EventsPage from "./pages/EventsPage";
import EventEditorPage from "./pages/EventEditorPage";
import CategoriesPage from "./pages/CategoriesPage";
import TestimonialsPage from "./pages/TestimonialsPage";
import RatingsPage from "./pages/RatingsPage";
import HomepagePage from "./pages/HomepagePage";
import MediaPage from "./pages/MediaPage";
import TeamPage from "./pages/TeamPage";
import AccountPage from "./pages/AccountPage";

/** Keep admin pages out of search engines (robots.txt also disallows /admin). */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = "Admin | Gagan Events";
    return () => {
      meta.remove();
      document.title = previousTitle;
    };
  }, []);
}

/** Mounted at /admin/* and loaded on demand, so visitors never download it. */
export default function AdminApp() {
  useNoIndex();
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="events/new" element={<EventEditorPage />} />
          <Route path="events/:id" element={<EventEditorPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="testimonials" element={<TestimonialsPage />} />
          <Route path="ratings" element={<RatingsPage />} />
          <Route path="homepage" element={<HomepagePage />} />
          <Route path="media" element={<MediaPage />} />
          <Route
            path="team"
            element={
              <RequireAdmin roles={["admin"]}>
                <TeamPage />
              </RequireAdmin>
            }
          />
          <Route path="account" element={<AccountPage />} />
          <Route
            path="*"
            element={
              <div className="rounded-2xl border border-border bg-card p-8 text-center">
                <p className="font-semibold">Page not found</p>
                <Link to="/admin" className="mt-2 inline-block text-sm font-medium text-gold-deep hover:underline">
                  Back to dashboard
                </Link>
              </div>
            }
          />
        </Route>
      </Routes>
    </AdminAuthProvider>
  );
}
