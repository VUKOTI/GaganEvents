/** Shapes database documents into the public API format. */

const titleCase = (slug) =>
  String(slug)
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export function serializeEventSummary(doc, categoryNames) {
  return {
    id: String(doc._id),
    slug: doc.slug,
    title: doc.title,
    subtitle: doc.subtitle ?? "",
    category: doc.category,
    categoryName: categoryNames?.get(doc.category) ?? titleCase(doc.category),
    shortDescription: doc.shortDescription,
    heroImage: doc.heroImage,
    budgetRange: doc.budgetRange ?? "",
    featured: Boolean(doc.featured),
    rating: { average: doc.ratingAverage ?? 0, count: doc.ratingCount ?? 0 },
  };
}

export function serializeEventDetail(doc, ratingSummary, categoryNames) {
  return {
    ...serializeEventSummary(doc, categoryNames),
    overview: doc.overview ?? "",
    featureSections: (doc.featureSections ?? []).map(({ image, subheading, description }) => ({
      image,
      subheading,
      description,
    })),
    gallery: doc.gallery ?? [],
    highlights: doc.highlights ?? [],
    decorDetails: doc.decorDetails ?? "",
    timeline: doc.timeline ?? [],
    youtubeEmbedLink: doc.youtubeEmbedLink ?? "",
    rating: ratingSummary,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function serializeTestimonial(doc) {
  const event = doc.event && typeof doc.event === "object" && doc.event.slug ? doc.event : null;
  return {
    id: String(doc._id),
    name: doc.name,
    role: doc.role ?? "",
    message: doc.message,
    event: event ? { slug: event.slug, title: event.title } : null,
    createdAt: doc.createdAt,
  };
}
