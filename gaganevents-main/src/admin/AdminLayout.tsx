import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  ExternalLink,
  Home,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Star,
  Tags,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import LiveIndicator from "@/components/LiveIndicator";
import { getSocket } from "@/lib/realtime";
import { cn } from "@/lib/utils";
import { useAdminAuth } from "./AdminAuth";
import { adminApi } from "./adminApi";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  adminOnly?: boolean;
  badge?: "pending";
}

const NAV: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/events", label: "Events", icon: CalendarDays },
  { to: "/admin/categories", label: "Categories", icon: Tags },
  { to: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote },
  { to: "/admin/ratings", label: "Ratings", icon: Star, badge: "pending" },
  { to: "/admin/homepage", label: "Homepage", icon: Home },
  { to: "/admin/media", label: "Media", icon: Images },
  { to: "/admin/team", label: "Team", icon: Users, adminOnly: true },
  { to: "/admin/account", label: "My account", icon: UserCog },
];

/** Keep admin data fresh when visitors rate or other admins edit content. */
function useAdminLiveRefresh() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const socket = getSocket();
    const refreshRatings = () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "ratings"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    };
    const refreshRatingStats = () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "events"] });
    };
    const refreshContent = () => queryClient.invalidateQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "me" });
    socket.on("rating:submitted", refreshRatings);
    socket.on("rating:updated", refreshRatingStats);
    socket.on("content:updated", refreshContent);
    return () => {
      socket.off("rating:submitted", refreshRatings);
      socket.off("rating:updated", refreshRatingStats);
      socket.off("content:updated", refreshContent);
    };
  }, [queryClient]);
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAdminAuth();
  const dashboard = useQuery({ queryKey: ["admin", "dashboard"], queryFn: ({ signal }) => adminApi.dashboard(signal) });
  const pending = dashboard.data?.ratings.pending ?? 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <img src="/favicon.png" alt="" width={36} height={36} className="h-9 w-9 rounded-full" />
        <div>
          <p className="font-cinzel text-base font-bold leading-tight text-gold-light">Gagan Events</p>
          <p className="text-xs text-cream/60">Admin panel</p>
        </div>
      </div>

      <nav aria-label="Admin" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.filter((n) => !n.adminOnly || user?.role === "admin").map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive ? "bg-white/10 text-gold-light" : "text-cream/75 hover:bg-white/5 hover:text-cream",
              )
            }
          >
            <Icon size={18} aria-hidden="true" />
            <span className="flex-1">{label}</span>
            {badge === "pending" && pending > 0 && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-semibold text-charcoal">
                {pending}
                <span className="sr-only"> awaiting review</span>
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 border-t border-white/10 p-4">
        <a href="/" target="_blank" rel="noopener" className="flex items-center gap-2 text-sm text-cream/75 hover:text-gold-light">
          <ExternalLink size={15} aria-hidden="true" /> View website
        </a>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-cream">{user?.name}</p>
            <p className="truncate text-xs capitalize text-cream/60">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-cream/80 ring-1 ring-white/15 hover:bg-white/10"
          >
            <LogOut size={14} aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useAdminLiveRefresh();
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="min-h-screen bg-muted/40">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-charcoal focus:px-4 focus:py-2 focus:text-cream"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-charcoal lg:block">
        <SidebarContent />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 border-none bg-charcoal p-0 text-cream [&>button]:text-cream">
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          <SidebarContent onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-muted lg:hidden"
            aria-label="Open navigation"
          >
            <Menu size={22} aria-hidden="true" />
          </button>
          <p className="font-cinzel text-sm font-bold text-gold-deep lg:hidden">Gagan Events</p>
          <div className="ml-auto">
            <LiveIndicator />
          </div>
        </header>
        <main id="admin-main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
