import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, Phone, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { usePrimaryPhone } from "@/hooks/useEventsApi";

const navItems = [
  { label: "Home", to: "/" },
  { label: "Services", to: "/services" },
  { label: "Events", to: "/events" },
  { label: "Blog", to: "/blog" },
  { label: "Reviews", to: "/#testimonials" },
  { label: "Contact", to: "#contact" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const phone = usePrimaryPhone();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [location]);

  const isActive = (to: string) =>
    to === "/" ? location.pathname === "/" && !location.hash : !to.includes("#") && location.pathname.startsWith(to);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-charcoal focus:px-4 focus:py-2 focus:text-cream"
      >
        Skip to content
      </a>
      <header
        className={cn(
          "sticky top-0 z-50 border-b transition-all duration-300",
          scrolled ? "border-border bg-background/90 shadow-sm backdrop-blur-lg" : "border-transparent bg-background",
        )}
      >
        <nav aria-label="Main" className="container mx-auto flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-3" aria-label="Gagan Events – home">
            <img src="/favicon.png" alt="" width={40} height={40} className="h-10 w-10 rounded-full ring-1 ring-gold/40" />
            <span className="font-cinzel text-xl font-bold tracking-wider text-gold-deep sm:text-2xl">Gagan Events</span>
          </Link>

          <div className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                aria-current={isActive(item.to) ? "page" : undefined}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground",
                  isActive(item.to) ? "text-gold-deep" : "text-foreground/75",
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {phone.href && (
            <a
              href={phone.href}
              className="hidden items-center gap-2 rounded-full bg-gold-gradient px-5 py-2.5 text-sm font-semibold text-charcoal transition-all hover:shadow-gold sm:inline-flex"
            >
              <Phone size={15} aria-hidden="true" /> Call us
            </a>
            )}
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="flex h-11 w-11 items-center justify-center rounded-full text-foreground hover:bg-muted lg:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              {open ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {open && (
            <motion.div
              id="mobile-menu"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-border bg-background lg:hidden"
            >
              <div className="container mx-auto flex flex-col gap-1 px-4 py-4 sm:px-6">
                {navItems.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    aria-current={isActive(item.to) ? "page" : undefined}
                    className={cn(
                      "rounded-xl px-4 py-3 text-base font-medium hover:bg-muted",
                      isActive(item.to) ? "text-gold-deep" : "text-foreground/80",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
                {phone.href && (
                <a
                  href={phone.href}
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-gold-gradient px-6 py-3 font-semibold text-charcoal"
                >
                  <Phone size={16} aria-hidden="true" /> Call {phone.display}
                </a>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
