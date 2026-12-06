/**
 * Google Analytics 4, loaded only when VITE_GA_MEASUREMENT_ID is set at build
 * time (e.g. "G-XXXXXXXXXX" in the Vercel project's environment variables).
 *
 * Tracks:
 *  - page_view on every in-app navigation (single-page app);
 *  - generate_lead when someone taps a phone, e-mail or WhatsApp link, so
 *    enquiries can be marked as conversions ("key events") in GA4.
 */

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

const MEASUREMENT_ID = ((import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined) ?? "").trim();
let started = false;

export const analyticsEnabled = /^G-[A-Z0-9]+$/i.test(MEASUREMENT_ID);

function gtag(...args: unknown[]) {
  window.gtag?.(...args);
}

export function initAnalytics() {
  if (!analyticsEnabled || started || typeof window === "undefined") return;
  started = true;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtagShim() {
    // GA expects the `arguments` object itself
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  gtag("js", new Date());
  gtag("config", MEASUREMENT_ID, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
  document.head.appendChild(script);

  // Contact clicks anywhere on the site count as leads.
  document.addEventListener(
    "click",
    (e) => {
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      const method = href.startsWith("tel:")
        ? "phone"
        : href.startsWith("mailto:")
          ? "email"
          : /^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href)
            ? "whatsapp"
            : null;
      if (method) gtag("event", "generate_lead", { method, link_url: href, page_path: window.location.pathname });
    },
    { capture: true },
  );
}

export function trackPageView(path: string) {
  if (!started) return;
  // Let the page set its title first.
  window.setTimeout(() => {
    gtag("event", "page_view", { page_path: path, page_location: window.location.href, page_title: document.title });
  }, 0);
}
