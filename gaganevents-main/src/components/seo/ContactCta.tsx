import { Link } from "react-router-dom";
import { ArrowRight, Mail, Phone } from "lucide-react";
import { useHomepage, usePrimaryPhone } from "@/hooks/useEventsApi";
import { heroWedding } from "@/lib/images";

/** Booking call-to-action used on service and blog pages (contact details come from the admin panel). */
export default function ContactCta({
  title = "Ready to plan your celebration?",
  text = "Tell us your date, venue and ideas. We'll suggest a design and share a detailed quote.",
  image = heroWedding,
}: {
  title?: string;
  text?: string;
  image?: string;
}) {
  const { contact } = useHomepage();
  const phone = usePrimaryPhone();
  return (
    <section className="relative isolate overflow-hidden py-20" aria-labelledby="contact-cta-heading">
      <img src={image} alt="" loading="lazy" decoding="async" className="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-charcoal/85" />
      <div className="container mx-auto px-4 text-center sm:px-6">
        <h2 id="contact-cta-heading" className="font-display text-3xl font-bold text-cream md:text-5xl">
          {title}
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-cream/80">{text}</p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {phone.href && (
            <a
              href={phone.href}
              className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-8 py-3.5 font-semibold text-charcoal transition-all hover:shadow-gold"
            >
              <Phone size={17} aria-hidden="true" /> Call {phone.display}
            </a>
          )}
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className="inline-flex items-center gap-2 rounded-full border-2 border-cream/40 px-8 py-3 font-semibold text-cream transition-colors hover:border-gold hover:text-gold-light"
            >
              <Mail size={17} aria-hidden="true" /> Email us
            </a>
          )}
          <Link to="/events" className="inline-flex items-center gap-2 px-4 py-3 font-semibold text-gold-light hover:gap-3 transition-all">
            Browse themes <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
