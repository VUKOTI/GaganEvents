import { Link } from "react-router-dom";
import { Heart, Instagram, Youtube, Facebook, Mail, Phone, MapPin, ExternalLink } from "lucide-react";
import { useHomepage } from "@/hooks/useEventsApi";
import { telHref } from "@/lib/siteContent";
import { SERVICES } from "@/seo/services";

const quickLinks = [
  { label: "Home", to: "/" },
  { label: "All services", to: "/services" },
  { label: "All events", to: "/events" },
  { label: "Wedding themes", to: "/events?category=wedding" },
  { label: "Corporate events", to: "/events?category=corporate" },
  { label: "Client reviews", to: "/#testimonials" },
  { label: "Ideas & guides", to: "/blog" },
];

export default function Footer() {
  const { contact } = useHomepage();
  // Profiles are edited in the admin panel; empty ones are not shown.
  const socialLinks = [
    { label: "Instagram", icon: Instagram, link: contact.social.instagram },
    { label: "YouTube", icon: Youtube, link: contact.social.youtube },
    { label: "Facebook", icon: Facebook, link: contact.social.facebook },
  ].filter((s) => s.link);
  const contacts = [
    ...contact.phones.map((p) => ({ icon: Phone, text: p, href: telHref(p) })),
    ...(contact.email ? [{ icon: Mail, text: contact.email, href: `mailto:${contact.email}` }] : []),
  ];

  return (
    <footer id="contact" className="bg-charcoal pb-10 pt-16 text-cream" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">
        Contact and site information
      </h2>
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mb-12 grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3">
              <img src="/favicon.png" alt="" width={48} height={48} className="h-12 w-12 rounded-full" />
              <div>
                <p className="font-cinzel text-2xl font-bold text-gold-light">Gagan Events</p>
                <p className="text-sm text-cream/70">By Gagan Supply</p>
              </div>
            </div>
            {contact.footerTagline && (
              <p className="mt-5 max-w-md leading-relaxed text-cream/75">{contact.footerTagline}</p>
            )}
            {socialLinks.length > 0 && (
              <ul className="mt-6 flex gap-3">
                {socialLinks.map(({ icon: Icon, link, label }) => (
                  <li key={label}>
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Gagan Events on ${label}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/30 text-gold-light transition-all hover:bg-gold hover:text-charcoal"
                    >
                      <Icon size={18} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <nav aria-label="Services">
            <h3 className="mb-4 font-display text-lg font-semibold text-cream">Services</h3>
            <ul className="flex flex-col gap-2.5">
              {SERVICES.map((s) => (
                <li key={s.slug}>
                  <Link to={`/${s.slug}`} className="text-cream/75 transition-colors hover:text-gold-light">
                    {s.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Footer">
            <h3 className="mb-4 font-display text-lg font-semibold text-cream">Explore</h3>
            <ul className="flex flex-col gap-2.5">
              {quickLinks.map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className="text-cream/75 transition-colors hover:text-gold-light">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href="https://rentals.gaganevents.com/"
                  className="inline-flex items-center gap-1.5 text-cream/75 transition-colors hover:text-gold-light"
                >
                  Gagan Rentals <ExternalLink size={13} aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>

          <div>
            <h3 className="mb-4 font-display text-lg font-semibold text-cream">Contact us</h3>
            <ul className="flex flex-col gap-3">
              {contacts.map(({ icon: Icon, text, href }) => (
                <li key={text}>
                  <a href={href} className="flex items-center gap-3 text-cream/75 transition-colors hover:text-gold-light">
                    <Icon size={17} className="shrink-0 text-gold" aria-hidden="true" />
                    {text}
                  </a>
                </li>
              ))}
              {contact.addressLines.length > 0 && (
                <li className="flex items-start gap-3 text-cream/75">
                  <MapPin size={17} className="mt-1 shrink-0 text-gold" aria-hidden="true" />
                  <address className="not-italic">
                    {contact.addressLines.map((line, i) => (
                      <span key={i} className="block">
                        {line}
                      </span>
                    ))}
                  </address>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="gold-line mb-6" />
        <div className="flex flex-col items-center justify-between gap-3 text-sm text-cream/60 md:flex-row">
          <p>© {new Date().getFullYear()} Gagan Events. All rights reserved.</p>
          <p className="flex items-center gap-1">
            Developed by <Heart size={13} className="text-gold" aria-label="love" />
            <a href="https://charansaimolabanti.vercel.app/" className="underline-offset-4 hover:text-gold-light hover:underline">
              Charansai Molabanti
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
