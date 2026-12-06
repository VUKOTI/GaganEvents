import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { notFoundSeo } from "@/seo/pages";
import { useSeo } from "@/seo/useSeo";

const NotFound = () => {
  const location = useLocation();
  useSeo(notFoundSeo(location.pathname));

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main id="main" className="flex flex-1 items-center justify-center px-4 py-24">
        <div className="text-center">
          <p className="eyebrow mb-3 text-gold-deep">Error 404</p>
          <h1 className="mb-4 font-display text-4xl font-bold text-foreground">Page not found</h1>
          <p className="mb-8 text-muted-foreground">The page you're looking for doesn't exist or has moved.</p>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/" className="rounded-full bg-gold-gradient px-6 py-3 font-semibold text-charcoal">
              Return home
            </Link>
            <Link to="/events" className="rounded-full border border-border px-6 py-3 font-semibold text-foreground hover:border-gold">
              Browse events
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
